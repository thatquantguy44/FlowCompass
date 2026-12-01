"""Shared reserved-capacity LP with scenario recourse and independently checked economics."""
import math

from optimization_core.builder import SparseProblemBuilder
from optimization_core.solver import HighsBackend
from optimization_core.verify import verify_solution

from sources_uses_api.compatibility import effective_matrix
from sources_uses_api.canonical import canonical_json
from sources_uses_api.problem import verify_dual


def verify_reservation_point(request, frontier, base, point):
    """Business oracle uses input records and reported flows, never LP row indices."""
    if not point["verified"] or point["status"] != "optimal":
        return False
    c = request.configuration
    sources, uses = {s.id: s for s in c.sources}, {u.id: u for u in c.uses}
    allowed = {(p["source_id"], p["use_id"]) for p in effective_matrix(c) if p["allowed"]}
    reserve = {r["source_id"]: r["nominal"] for r in point["reservations"]}
    scenarios = {r["id"]: r for r in point["scenarios"]}
    close = lambda a, b: math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-9)
    if len(reserve) != len(point["reservations"]) or set(reserve) != set(sources) or len(scenarios) != len(point["scenarios"]) or set(scenarios) != {s.id for s in frontier.scenarios}:
        return False
    if any(not math.isfinite(v) or v < 0 or v > sources[s].amount + 1e-9*max(1, sources[s].amount) for s, v in reserve.items()):
        return False
    base_id = next(s.id for s in frontier.scenarios if all(v == 1 for v in s.retained.values()))
    base_cost = 0.0
    for scenario in frontier.scenarios:
        report = scenarios[scenario.id]
        draws = dict.fromkeys(sources, 0.0)
        coverage = dict.fromkeys(uses, 0.0)
        seen = set()
        for f in report["flows"]:
            sid, uid, nominal = f["source_id"], f["use_id"], f["nominal"]
            if (sid, uid) not in allowed or (sid, uid) in seen or not math.isfinite(nominal) or nominal < 0:
                return False
            seen.add((sid, uid))
            if any(nominal > upper+1e-9*max(1, upper) for upper in (sources[sid].maximum, uses[uid].maximum) if upper is not None):
                return False
            if not close(f["coverage"], nominal*(1-sources[sid].haircut_pct/100)):
                return False
            draws[sid] += nominal
            coverage[uid] += f["coverage"]
            if scenario.id == base_id:
                base_cost += nominal*sources[sid].cost_bps/10000
        for sid, draw in draws.items():
            limit = reserve[sid]*scenario.retained[sid]
            if draw > limit+1e-9*max(1, limit):
                return False
        for uid, amount in coverage.items():
            use = uses[uid]
            minimum = use.amount if use.policy == "hard" else use.amount*point["target_pct"]/100 if scenario.id != base_id else 0.0
            if amount > use.amount+1e-9*max(1, use.amount) or amount < minimum-1e-9*max(1, use.amount):
                return False
        if not close(report["coverage"], math.fsum(coverage.values())) or not close(report["shortfall"], math.fsum(u.amount-coverage[u.id] for u in c.uses)):
            return False
        if scenario.id == base_id:
            for stage in base["stages"]:
                value = math.fsum((u.amount-coverage[u.id])*u.shortfall_penalty_bps for u in c.uses if u.policy == "soft" and u.priority_tier == stage["tier"])
                if not close(value, stage["weighted_shortfall"]):
                    return False
    charge = math.fsum(reserve[sid]*frontier.reservation_cost_bps[sid]/10000 for sid in reserve)
    return close(point["base_funding_cost_annual"], base_cost) and close(point["reservation_cost_annual"], charge) and close(point["total_cost_annual"], charge+base_cost)


def optimize_frontier(request, frontier, base):
    c = request.configuration
    sources, uses = sorted(c.sources, key=lambda s: s.id), sorted(c.uses, key=lambda u: u.id)
    allowed = {(p["source_id"], p["use_id"]) for p in effective_matrix(c) if p["allowed"]}
    base_id = next(s.id for s in frontier.scenarios if all(v == 1 for v in s.retained.values()))
    scale = max([1.0, *[u.amount for u in uses]])
    costs = [s.cost_bps for s in sources]+list(frontier.reservation_cost_bps.values())
    positive = [v for v in costs if v > 0]
    factor = max(costs) or 1.0
    if positive and min(positive)/factor < 1e-6:
        raise ValueError("Reservation coefficient range is unsupported.")
    points = []
    for target in frontier.targets_pct:
        point = dict(target_pct=target, status="unverified", verified=False, reservations=[], scenarios=[], base_funding_cost_annual=None, reservation_cost_annual=None, total_cost_annual=None,
                     verification=dict(primal=False, dual=False, business=False))
        if not base["verified"]:
            point["status"] = base["status"]
            points.append(point)
            continue
        b = SparseProblemBuilder()
        b.add_variable("zero", upper=0)
        reserved = {s.id: b.add_variable(f"reserve:{s.id}", upper=s.amount/scale, objective=frontier.reservation_cost_bps[s.id]/factor) for s in sources}
        lanes, gaps = {}, {}
        for scenario in frontier.scenarios:
            for s in sources:
                for u in uses:
                    if (s.id, u.id) not in allowed:
                        continue
                    upper = min([s.amount, *[v for v in (s.maximum, u.maximum) if v is not None]])/scale
                    lanes[(scenario.id, s.id, u.id)] = b.add_variable("flow:"+canonical_json([scenario.id, s.id, u.id]), upper=upper, objective=s.cost_bps/factor if scenario.id == base_id else 0)
            for s in sources:
                row = {idx: 1 for (sc, sid, _), idx in lanes.items() if sc == scenario.id and sid == s.id}
                row[reserved[s.id]] = -scenario.retained[s.id]
                b.add_row("capacity:"+canonical_json([scenario.id, s.id]), row, upper=0)
            for u in uses:
                row = {lanes[(scenario.id, s.id, u.id)]: 1-s.haircut_pct/100 for s in sources if (scenario.id, s.id, u.id) in lanes}
                if scenario.id == base_id and u.policy == "soft":
                    gaps[u.id] = b.add_variable(f"gap:{u.id}", upper=u.amount/scale)
                    row[gaps[u.id]] = 1
                lower = u.amount/scale if u.policy == "hard" or scenario.id == base_id else u.amount/scale*target/100
                b.add_row("coverage:"+canonical_json([scenario.id, u.id]), row, lower=lower, upper=u.amount/scale)
        for stage in base["stages"]:
            weight = max([u.shortfall_penalty_bps for u in uses if u.policy == "soft" and u.priority_tier == stage["tier"]]) or 1
            b.add_row(f"priority:{stage['tier']}", {gaps[u.id]: u.shortfall_penalty_bps/weight for u in uses if u.policy == "soft" and u.priority_tier == stage["tier"]}, lower=stage["weighted_shortfall"]/scale/weight, upper=stage["weighted_shortfall"]/scale/weight)
        problem = b.build()
        solution = HighsBackend().solve(problem)
        if solution.status != "optimal":
            point["status"] = solution.status
            points.append(point)
            continue
        primal, dual = verify_solution(problem, solution).passed, verify_dual(problem, solution)
        if not primal or not dual:
            points.append(point)
            continue
        point.update(status="optimal", verified=True, reservations=[dict(source_id=s.id, nominal=float(solution.primal[reserved[s.id]]*scale)) for s in sources])
        for scenario in frontier.scenarios:
            flows = [dict(source_id=sid, use_id=uid, nominal=float(solution.primal[idx]*scale), coverage=float(solution.primal[idx]*scale*(1-next(s.haircut_pct for s in sources if s.id == sid)/100))) for (sc, sid, uid), idx in lanes.items() if sc == scenario.id and solution.primal[idx] > 0]
            coverage = math.fsum(f["coverage"] for f in flows)
            point["scenarios"].append(dict(id=scenario.id, flows=flows, coverage=coverage, shortfall=max(0, math.fsum(u.amount for u in uses)-coverage)))
        point["reservation_cost_annual"] = math.fsum(row["nominal"]*frontier.reservation_cost_bps[row["source_id"]]/10000 for row in point["reservations"])
        point["base_funding_cost_annual"] = math.fsum(f["nominal"]*next(s.cost_bps for s in sources if s.id == f["source_id"])/10000 for sc in point["scenarios"] if sc["id"] == base_id for f in sc["flows"])
        point["total_cost_annual"] = point["reservation_cost_annual"]+point["base_funding_cost_annual"]
        business = verify_reservation_point(request, frontier, base, point) and math.isclose(point["total_cost_annual"], solution.objective_value*scale*factor/10000, rel_tol=1e-9, abs_tol=1e-9)
        point["verification"] = dict(primal=primal, dual=dual, business=business)
        if not business:
            point.update(status="unverified", verified=False, reservations=[], scenarios=[], base_funding_cost_annual=None, reservation_cost_annual=None, total_cost_annual=None)
        points.append(point)
    return dict(schema_version="sxu-reserve-frontier-result/1", base_scenario_id=base_id, cost_basis="annual_reservation_charge_plus_base_drawn_funding", points=points)
