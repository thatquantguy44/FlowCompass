"""Isolated lane-cost model experiment. Not exposed through the service API or UI.

Its input hash includes the explicit costs; output cannot be consumed as a normal
workspace solve or review artifact. The existing LP wire contract is unchanged.
"""

import math

from optimization_core.solver import HighsBackend
from optimization_core.verify import verify_solution

from sources_uses_api.canonical import canonical_hash
from sources_uses_api.compatibility import effective_matrix
from sources_uses_api.contracts import configuration_hash, request_hash
from sources_uses_api.problem import build_problem, validate_model_input, verify_dual
from sources_uses_api.verification import MODEL_VERSION, source_mode, summarize, verify_result


def solve_lane_cost_experiment(request, costs):
    """Test non-negative annual lane bps on nominal draws, preserving tier priorities."""
    validate_model_input(request)
    if configuration_hash(request.configuration) != request.configuration_hash:
        raise ValueError("Configuration hash does not match the input book.")
    allowed = {
        (p["source_id"], p["use_id"])
        for p in effective_matrix(request.configuration)
        if p["allowed"]
    }
    if not isinstance(costs, list) or len(costs) > len(allowed):
        raise ValueError("Lane costs must be a bounded list of eligible pairs.")
    values = {}
    for row in costs:
        if not isinstance(row, dict) or set(row) != {"source_id", "use_id", "cost_bps"}:
            raise ValueError("Invalid lane-cost entry.")
        pair = (row["source_id"], row["use_id"])
        cost = row["cost_bps"]
        if (
            not all(isinstance(part, str) for part in pair)
            or pair not in allowed
            or pair in values
            or isinstance(cost, bool)
            or not isinstance(cost, (int, float))
            or not math.isfinite(cost)
            or not 0 <= cost <= 1e7
        ):
            raise ValueError("Invalid or duplicate lane cost.")
        values[pair] = float(cost)
    source_by_id = {s.id: s for s in request.configuration.sources}
    coefficients = [source_by_id[s].cost_bps + values.get((s, u), 0.0) for s, u in allowed]
    positive = [v for v in coefficients if v > 0]
    if any(v > 1e7 for v in coefficients) or (positive and min(positive) / max(positive) < 1e-6):
        raise ValueError("Combined lane coefficients exceed supported numerical bounds.")
    normalized = [
        {"source_id": s, "use_id": u, "cost_bps": cost} for (s, u), cost in sorted(values.items())
    ]
    version = "sxu-lane-cost-experiment/1"
    output = dict(
        model_version=version,
        base_request_hash=request_hash(request),
        configuration_hash=request.configuration_hash,
        currency=request.currency,
        lane_costs=normalized,
        experiment_hash=canonical_hash(
            {
                "model_version": version,
                "base_request_hash": request_hash(request),
                "lane_costs": normalized,
            }
        ),
        status="unverified",
        verified=False,
        flows=[],
        totals=None,
    )
    backend, locks, stages = HighsBackend(), [], []
    tiers = sorted({u.priority_tier for u in request.configuration.uses if u.policy == "soft"})
    for tier in [*tiers, None]:
        built = build_problem(request, locks, tier=tier, lane_costs=values)
        solution = backend.solve(built.problem)
        if solution.status != "optimal":
            output["status"] = solution.status
            return output
        if not verify_solution(built.problem, solution).passed or not verify_dual(
            built.problem, solution
        ):
            return output
        if tier is not None:
            locks.append((tier, solution.objective_value))
            stages.append(
                dict(
                    tier=tier,
                    weighted_shortfall=solution.objective_value
                    * built.scale
                    * built.objective_factor,
                )
            )
    flows = [
        dict(
            source_id=s,
            use_id=u,
            nominal=float(solution.primal[idx] * built.scale),
            coverage=float(
                solution.primal[idx] * built.scale * (1 - source_by_id[s].haircut_pct / 100)
            ),
        )
        for (s, u), idx in built.lanes.items()
        if solution.primal[idx] > 0
    ]
    used, covered, gaps, totals = summarize(request, flows)
    # Verify business constraints using the established independent checker. The
    # experiment's added cost is checked independently after primal/dual checks.
    candidate = dict(
        status="optimal",
        configuration_hash=request.configuration_hash,
        request_hash=request_hash(request),
        currency=request.currency,
        model_version=MODEL_VERSION,
        source_mode=source_mode(request),
        flows=flows,
        totals=totals,
        stages=stages,
        sources=[
            dict(source_id=s.id, used=used[s.id], idle=s.amount - used[s.id], capacity=s.amount)
            for s in sorted(request.configuration.sources, key=lambda s: s.id)
        ],
        uses=[
            dict(use_id=u.id, coverage=covered[u.id], shortfall=gaps[u.id], demand=u.amount)
            for u in sorted(request.configuration.uses, key=lambda u: u.id)
        ],
    )
    if not verify_result(request, candidate):
        return output
    lane_cost = math.fsum(
        f["nominal"] * values.get((f["source_id"], f["use_id"]), 0.0) / 10000 for f in flows
    )
    solver_cost = solution.objective_value * built.scale * built.objective_factor / 10000
    if not math.isclose(
        solver_cost, totals["funding_cost_annual"] + lane_cost, rel_tol=1e-9, abs_tol=1e-8
    ):
        return output
    extended = {
        **totals,
        "lane_cost_annual": lane_cost,
        "objective_annual": totals["objective_annual"] + lane_cost,
    }
    output.update(status="optimal", verified=True, flows=flows, totals=extended)
    return output
