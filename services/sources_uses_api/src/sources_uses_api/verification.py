"""Independent business verification: does not use LP rows or the product builder."""

import math

from sources_uses_api.compatibility import effective_matrix
from sources_uses_api.contracts import LaneSolveRequest, request_hash

MODEL_VERSION = "sxu-continuous-lp/1"
LANE_MODEL_VERSION = "sxu-continuous-lp/2"


def source_mode(request):
    records = [
        *request.configuration.sources,
        *request.configuration.uses,
        *request.configuration.compatibility,
    ]
    if isinstance(request, LaneSolveRequest):
        records.extend(request.lane_costs)
    modes = {r.provenance for r in records}
    return "SIM" if modes == {"sim"} else "USER_INPUT" if modes == {"user_input"} else "MIXED"


def summarize(request, flows):
    c = request.configuration
    used = {s.id: 0.0 for s in c.sources}
    covered = {u.id: 0.0 for u in c.uses}
    sources = {s.id: s for s in c.sources}
    funding = internal = unclassified = lane_cost = 0.0
    costs = (
        {(row.source_id, row.use_id): row.cost_bps for row in request.lane_costs}
        if isinstance(request, LaneSolveRequest)
        else {}
    )
    for flow in flows:
        s = sources[flow["source_id"]]
        used[s.id] += flow["nominal"]
        covered[flow["use_id"]] += flow["coverage"]
        funding += flow["nominal"] * s.cost_bps / 10000
        lane_cost += flow["nominal"] * costs.get((flow["source_id"], flow["use_id"]), 0.0) / 10000
        if s.internality == "internal":
            internal += flow["coverage"]
        if s.internality == "unclassified":
            unclassified += flow["coverage"]
    gaps = {u.id: max(0.0, u.amount - covered[u.id]) for u in c.uses}
    penalty = sum(
        gaps[u.id] * u.shortfall_penalty_bps / 10000 for u in c.uses if u.policy == "soft"
    )
    coverage = sum(covered.values())
    totals = dict(
        nominal=sum(used.values()),
        coverage=coverage,
        demand=sum(u.amount for u in c.uses),
        shortfall=sum(gaps.values()),
        funding_cost_annual=funding,
        shortfall_penalty_annual=penalty,
        objective_annual=funding + penalty,
        internalization_rate=internal / coverage if coverage > 0 and unclassified == 0 else None,
        unclassified_coverage=unclassified,
    )
    if isinstance(request, LaneSolveRequest):
        totals["lane_cost_annual"] = lane_cost
        totals["objective_annual"] += lane_cost
    return used, covered, gaps, totals


def verify_result(request, result):
    """Check source identity, allowed flows, ticket/capacity/coverage, tiers and all totals."""
    try:
        if isinstance(request, LaneSolveRequest):
            LaneSolveRequest.model_validate(request.model_dump(mode="json"))
            if result.get("api_schema_version") != request.api_schema_version:
                return False
        if (
            result["status"] != "optimal"
            or result["configuration_hash"] != request.configuration_hash
            or result["request_hash"] != request_hash(request)
            or result["currency"] != request.currency
            or result["model_version"]
            != (LANE_MODEL_VERSION if isinstance(request, LaneSolveRequest) else MODEL_VERSION)
            or result["source_mode"] != source_mode(request)
        ):
            return False
        c = request.configuration
        sources = {s.id: s for s in c.sources}
        uses = {u.id: u for u in c.uses}
        allowed = {(p["source_id"], p["use_id"]) for p in effective_matrix(c) if p["allowed"]}

        def bound_tolerance(value):
            return 1e-9 * max(abs(value), 1e-9)

        def close(a, b):
            return (a is None and b is None) or (
                isinstance(a, int | float)
                and not isinstance(a, bool)
                and isinstance(b, int | float)
                and not isinstance(b, bool)
                and math.isfinite(a)
                and math.isfinite(b)
                and abs(a - b) <= max(1e-8, 1e-9 * max(abs(a), abs(b)))
            )

        seen = set()
        for f in result["flows"]:
            pair = f["source_id"], f["use_id"]
            if pair in seen or pair not in allowed:
                return False
            seen.add(pair)
            s, u = sources[pair[0]], uses[pair[1]]
            x = f["nominal"]
            if (
                isinstance(x, bool)
                or not math.isfinite(x)
                or x < 0
                or not close(f["coverage"], x * (1 - s.haircut_pct / 100))
            ):
                return False
            if any(
                x > upper + bound_tolerance(upper)
                for upper in (s.maximum, u.maximum)
                if upper is not None
            ):
                return False
        used, covered, gaps, totals = summarize(request, result["flows"])
        if any(used[s.id] > s.amount + bound_tolerance(s.amount) for s in c.sources):
            return False
        if any(
            covered[u.id] > u.amount + bound_tolerance(u.amount)
            or (
                u.policy == "hard"
                and (
                    gaps[u.id] > bound_tolerance(u.amount) or (u.amount > 0 and covered[u.id] == 0)
                )
            )
            for u in c.uses
        ):
            return False
        if set(result["totals"]) != set(totals) or any(
            not close(v, result["totals"][k]) for k, v in totals.items()
        ):
            return False
        if isinstance(request, LaneSolveRequest):
            costs = {(row.source_id, row.use_id): row.cost_bps for row in request.lane_costs}
            independent_lane = math.fsum(
                flow["nominal"] * costs.get((flow["source_id"], flow["use_id"]), 0.0) / 10000
                for flow in result["flows"]
            )
            independent_funding = math.fsum(
                flow["nominal"] * sources[flow["source_id"]].cost_bps / 10000
                for flow in result["flows"]
            )
            independent_penalty = math.fsum(
                max(
                    0.0,
                    use.amount
                    - math.fsum(
                        flow["nominal"] * (1 - sources[flow["source_id"]].haircut_pct / 100)
                        for flow in result["flows"]
                        if flow["use_id"] == use.id
                    ),
                )
                * use.shortfall_penalty_bps
                / 10000
                for use in c.uses
                if use.policy == "soft"
            )

            def strict(a, b):
                return math.isclose(a, b, rel_tol=1e-9, abs_tol=0.0)

            if not all(
                (
                    strict(result["totals"]["lane_cost_annual"], independent_lane),
                    strict(result["totals"]["funding_cost_annual"], independent_funding),
                    strict(result["totals"]["shortfall_penalty_annual"], independent_penalty),
                    strict(
                        result["totals"]["objective_annual"],
                        independent_funding + independent_lane + independent_penalty,
                    ),
                )
            ):
                return False
        if [r["source_id"] for r in result["sources"]] != sorted(sources) or [
            r["use_id"] for r in result["uses"]
        ] != sorted(uses):
            return False
        for row in result["sources"]:
            s = sources[row["source_id"]]
            if (
                not close(row["used"], used[s.id])
                or not close(row["idle"], s.amount - used[s.id])
                or not close(row["capacity"], s.amount)
            ):
                return False
        for row in result["uses"]:
            u = uses[row["use_id"]]
            if (
                not close(row["coverage"], covered[u.id])
                or not close(row["shortfall"], gaps[u.id])
                or not close(row["demand"], u.amount)
            ):
                return False
        tiers = sorted({u.priority_tier for u in c.uses if u.policy == "soft"})
        if [r["tier"] for r in result["stages"]] != tiers:
            return False
        for row in result["stages"]:
            members = [u for u in c.uses if u.policy == "soft" and u.priority_tier == row["tier"]]
            factor = max([u.shortfall_penalty_bps for u in members], default=0.0) or 1.0
            actual = sum(
                (0.0 if gaps[u.id] <= bound_tolerance(u.amount) else gaps[u.id])
                * (u.shortfall_penalty_bps / factor)
                for u in members
            )
            if not close(row["weighted_shortfall"] / factor, actual):
                return False
        return True
    except (KeyError, TypeError, ValueError, OverflowError):
        return False
