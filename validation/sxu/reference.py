"""Dense, native-unit reference formulation from raw input records.

No product imports or reported priority targets are used. The only numerical
engine dependency is SciPy/HiGHS, deliberately shared under MV-DEC-002.
"""

from copy import deepcopy
from datetime import datetime, timedelta
import math

import numpy as np
from scipy.optimize import linprog


def _at(value):
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        raise ValueError("Reference timestamps require an offset")
    return parsed


def eligible_pairs(book):
    declarations = {(r["source_id"], r["use_id"]): r["status"] for r in book["compatibility"]}
    return [
        (s["id"], u["id"])
        for s in book["sources"]
        for u in book["uses"]
        if s["currency"] == u["currency"] and declarations.get((s["id"], u["id"])) == "allowed"
    ]


def timed_book(book, schedule):
    result = deepcopy(book)
    as_of = _at(schedule["as_of"])
    times, blocked, deadlines = {}, set(), {}
    for row in [*schedule["sources"], *schedule["uses"]]:
        e = row["evidence"]
        if (
            e["reconciliation"] != "RECONCILED"
            or not e["origin"]
            or not all(e.get(k) for k in ("effective_at", "captured_at", "expires_at"))
        ):
            raise ValueError("Reference timing evidence is incomplete")
        if not _at(e["effective_at"]) <= _at(e["captured_at"]) <= as_of < _at(e["expires_at"]):
            raise ValueError("Reference timing evidence clocks are inconsistent")
    for row in schedule["sources"]:
        instruction, available = _at(row["instruction_at"]), _at(row["available_at"])
        if available < instruction + timedelta(minutes=row["time_to_cash_minutes"]):
            raise ValueError("Reference availability contradicts time-to-cash")
        times[row["source_id"]] = max(as_of, available)
        if row["calendar"] != "OPEN" or instruction > _at(row["cutoff_at"]):
            blocked.add(row["source_id"])
    for row in schedule["uses"]:
        deadlines[row["use_id"]] = _at(row["deadline_at"])
        if deadlines[row["use_id"]] < as_of:
            raise ValueError("Reference deadline precedes as-of")
    permitted = set(eligible_pairs(book))
    exclusions = []
    for rule in result["compatibility"]:
        pair = rule["source_id"], rule["use_id"]
        if pair in permitted and (pair[0] in blocked or times[pair[0]] > deadlines[pair[1]]):
            rule["status"] = "denied"
            exclusions.append(pair)
    return result, sorted(exclusions)


def permission_book(book, changes):
    result = deepcopy(book)
    for change in changes:
        found = next(
            (
                r
                for r in result["compatibility"]
                if r["source_id"] == change["source_id"] and r["use_id"] == change["use_id"]
            ),
            None,
        )
        if found is None:
            result["compatibility"].append(
                dict(
                    source_id=change["source_id"],
                    use_id=change["use_id"],
                    status=change["status"],
                    note="Reference permission scenario",
                    provenance="user_input",
                )
            )
        else:
            found["status"] = change["status"]
    return result


class DenseLP:
    """Small reference-only LP; explicit dense rows and original input units."""

    def __init__(self):
        self.bounds = [(0.0, 0.0)]  # Fixed zero handles an empty eligible graph.
        self.upper = []
        self.equal = []

    def variable(self, upper=None):
        self.bounds.append((0.0, upper))
        return len(self.bounds) - 1

    def row(self, coefficients, rhs, equality=False):
        (self.equal if equality else self.upper).append((dict(coefficients), float(rhs)))

    def minimize(self, objective):
        n = len(self.bounds)

        def matrix(rows):
            if not rows:
                return None, None
            a = np.zeros((len(rows), n))
            for i, (terms, _) in enumerate(rows):
                for j, value in terms.items():
                    a[i, j] = value
            return a, np.asarray([rhs for _, rhs in rows])

        a, b = matrix(self.upper)
        eq, rhs = matrix(self.equal)
        c = np.zeros(n)
        for j, value in objective.items():
            c[j] = value
        solved = linprog(c, A_ub=a, b_ub=b, A_eq=eq, b_eq=rhs, bounds=self.bounds, method="highs")
        status = {0: "optimal", 1: "limit", 2: "infeasible", 3: "unbounded"}.get(
            solved.status, "error"
        )
        return dict(
            status=status,
            x=solved.x,
            objective=float(solved.fun) if solved.fun is not None else None,
        )


def _draw_variables(lp, book):
    sources = {s["id"]: s for s in book["sources"]}
    uses = {u["id"]: u for u in book["uses"]}
    lanes = {}
    for sid, uid in eligible_pairs(book):
        limits = [v for v in (sources[sid]["maximum"], uses[uid]["maximum"]) if v is not None]
        lanes[sid, uid] = lp.variable(min(limits) if limits else None)
    return lanes


def _coverage(book, lanes, uid):
    return {
        j: 1 - s["haircut_pct"] / 100
        for s in book["sources"]
        if (j := lanes.get((s["id"], uid))) is not None
    }


def _flows(book, lanes, x):
    factors = {s["id"]: 1 - s["haircut_pct"] / 100 for s in book["sources"]}
    return [
        dict(source_id=sid, use_id=uid, nominal=float(x[j]), coverage=float(x[j] * factors[sid]))
        for (sid, uid), j in sorted(lanes.items())
        if x[j] > 0
    ]


def solve_book(book):
    lp = DenseLP()
    lanes = _draw_variables(lp, book)
    gaps = {u["id"]: lp.variable(u["amount"]) for u in book["uses"] if u["policy"] == "soft"}
    for s in book["sources"]:
        lp.row({j: 1 for (sid, _), j in lanes.items() if sid == s["id"]}, s["amount"])
    for u in book["uses"]:
        terms = _coverage(book, lanes, u["id"])
        if u["id"] in gaps:
            terms[gaps[u["id"]]] = 1
        lp.row(terms, u["amount"], equality=True)
    stages = []
    tiers = sorted({u["priority_tier"] for u in book["uses"] if u["policy"] == "soft"})
    for tier in tiers:
        objective = {
            gaps[u["id"]]: u["shortfall_penalty_bps"]
            for u in book["uses"]
            if u["policy"] == "soft" and u["priority_tier"] == tier
        }
        solved = lp.minimize(objective)
        if solved["status"] != "optimal":
            return dict(status=solved["status"], flows=[], stages=[])
        target = math.fsum(weight * solved["x"][j] for j, weight in objective.items())
        stages.append(dict(tier=tier, weighted_shortfall=target))
        lp.row(objective, target, equality=True)
    costs = {
        j: next(s["cost_bps"] for s in book["sources"] if s["id"] == sid) / 10000
        for (sid, _), j in lanes.items()
    }
    solved = lp.minimize(costs)
    return dict(
        status=solved["status"],
        flows=_flows(book, lanes, solved["x"]) if solved["status"] == "optimal" else [],
        stages=stages,
    )


def minimum_hard_gap(book):
    """Separate diagnostic LP with only hard-demand gaps in its objective."""
    lp = DenseLP()
    lanes = _draw_variables(lp, book)
    gaps = {u["id"]: lp.variable(u["amount"]) for u in book["uses"]}
    for s in book["sources"]:
        lp.row({j: 1 for (sid, _), j in lanes.items() if sid == s["id"]}, s["amount"])
    for u in book["uses"]:
        row = _coverage(book, lanes, u["id"])
        row[gaps[u["id"]]] = 1
        lp.row(row, u["amount"], equality=True)
    solved = lp.minimize({gaps[u["id"]]: 1 for u in book["uses"] if u["policy"] == "hard"})
    if solved["status"] != "optimal":
        raise RuntimeError("Reference diagnostic could not be solved")
    return solved["objective"]


def solve_frontier(book, frontier, original_stages):
    base_id = next(
        s["id"] for s in frontier["scenarios"] if all(v == 1 for v in s["retained"].values())
    )
    points = []
    for target in frontier["targets_pct"]:
        lp = DenseLP()
        reserves = {s["id"]: lp.variable(s["amount"]) for s in book["sources"]}
        draws = {s["id"]: _draw_variables(lp, book) for s in frontier["scenarios"]}
        base_gaps = {
            u["id"]: lp.variable(u["amount"]) for u in book["uses"] if u["policy"] == "soft"
        }
        for scenario in frontier["scenarios"]:
            lanes = draws[scenario["id"]]
            for source in book["sources"]:
                terms = {j: 1 for (sid, _), j in lanes.items() if sid == source["id"]}
                terms[reserves[source["id"]]] = -scenario["retained"][source["id"]]
                lp.row(terms, 0)
            for use in book["uses"]:
                terms = _coverage(book, lanes, use["id"])
                demand = use["amount"]
                if scenario["id"] == base_id or use["policy"] == "hard":
                    if scenario["id"] == base_id and use["policy"] == "soft":
                        terms[base_gaps[use["id"]]] = 1
                    lp.row(terms, demand, equality=True)
                else:
                    lp.row(terms, demand)
                    lp.row({j: -v for j, v in terms.items()}, -demand * target / 100)
        for stage in original_stages:
            terms = {
                base_gaps[u["id"]]: u["shortfall_penalty_bps"]
                for u in book["uses"]
                if u["policy"] == "soft" and u["priority_tier"] == stage["tier"]
            }
            lp.row(terms, stage["weighted_shortfall"], equality=True)
        objective = {
            j: frontier["reservation_cost_bps"][sid] / 10000 for sid, j in reserves.items()
        }
        for (sid, _), j in draws[base_id].items():
            objective[j] = next(s["cost_bps"] for s in book["sources"] if s["id"] == sid) / 10000
        solved = lp.minimize(objective)
        if solved["status"] != "optimal":
            points.append(
                dict(target_pct=target, status=solved["status"], reservations=[], scenarios=[])
            )
            continue
        points.append(
            dict(
                target_pct=target,
                status="optimal",
                reservations=[
                    dict(source_id=sid, nominal=float(solved["x"][j]))
                    for sid, j in reserves.items()
                ],
                scenarios=[
                    dict(id=s["id"], flows=_flows(book, draws[s["id"]], solved["x"]))
                    for s in frontier["scenarios"]
                ],
            )
        )
    return dict(base_scenario_id=base_id, points=points)


def solve_decision(payload):
    book = payload["solve_request"]["configuration"]
    base = solve_book(book)
    result = dict(base=base, timed=None, permission=None, frontier=None)
    if payload["timing"]:
        derived, exclusions = timed_book(book, payload["timing"])
        result["timed"] = dict(book=derived, excluded_pairs=exclusions, **solve_book(derived))
    if payload["permission_changes"]:
        derived = permission_book(book, payload["permission_changes"])
        result["permission"] = dict(book=derived, **solve_book(derived))
    if payload["frontier"]:
        if base["status"] == "optimal":
            result["frontier"] = solve_frontier(book, payload["frontier"], base["stages"])
        else:
            result["frontier"] = dict(
                base_scenario_id=None,
                points=[
                    dict(target_pct=q, status=base["status"], reservations=[], scenarios=[])
                    for q in payload["frontier"]["targets_pct"]
                ],
            )
    return result
