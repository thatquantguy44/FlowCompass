"""Verified, single-currency, lexicographic continuous funding optimizer."""

import math
from time import perf_counter

from optimization_core.solver import HighsBackend
from optimization_core.verify import verify_solution

from sources_uses_api.contracts import LaneSolveRequest, SolveRequest, request_hash
from sources_uses_api.lane_formulation import verify_lane_formulation
from sources_uses_api.problem import build_problem, validate_model_input, verify_dual
from sources_uses_api.verification import (
    LANE_MODEL_VERSION,
    MODEL_VERSION,
    source_mode,
    summarize,
    verify_result,
)


def solve_request(request: SolveRequest):
    started = perf_counter()
    validate_model_input(request)
    lane_costs = (
        {(row.source_id, row.use_id): row.cost_bps for row in request.lane_costs}
        if isinstance(request, LaneSolveRequest)
        else None
    )
    base = dict(
        api_schema_version=request.api_schema_version,
        model_version=LANE_MODEL_VERSION if lane_costs is not None else MODEL_VERSION,
        request_hash=request_hash(request),
        configuration_hash=request.configuration_hash,
        currency=request.currency,
        source_mode=source_mode(request),
        status="unverified",
        verified=False,
        flows=[],
        sources=[],
        uses=[],
        totals=None,
        stages=[],
        diagnostic=None,
        verification=dict(business_passed=False, lp_primal_passed=False, lp_dual_passed=False),
        solver=dict(
            backend="scipy-highs",
            formulation="LP",
            dual_semantics="FINAL_COST_STAGE_CONDITIONAL_ON_FIXED_TIERS",
            runtime_seconds=0.0,
        ),
    )
    backend = HighsBackend()
    locks = []
    tiers = sorted({u.priority_tier for u in request.configuration.uses if u.policy == "soft"})
    for tier in [*tiers, None]:
        built = build_problem(request, locks, tier=tier, lane_costs=lane_costs)
        if lane_costs is not None and not verify_lane_formulation(request, built, locks, tier):
            base["solver"]["runtime_seconds"] = perf_counter() - started
            return base
        solution = backend.solve(built.problem)
        if solution.status != "optimal":
            base["status"] = solution.status
            if solution.status == "infeasible":
                diagnostic = build_problem(request, diagnostic=True, lane_costs=lane_costs)
                diagnostic_valid = lane_costs is None or verify_lane_formulation(
                    request, diagnostic, (), None, diagnostic=True
                )
                candidate = backend.solve(diagnostic.problem) if diagnostic_valid else None
                if (
                    candidate is not None
                    and candidate.status == "optimal"
                    and verify_solution(diagnostic.problem, candidate).passed
                    and verify_dual(diagnostic.problem, candidate)
                ):
                    gaps = [
                        dict(
                            use_id=u.id,
                            gap=float(candidate.primal[diagnostic.gaps[u.id]] * diagnostic.scale),
                        )
                        for u in request.configuration.uses
                        if u.policy == "hard"
                    ]
                    base["diagnostic"] = dict(
                        minimum_hard_gap=sum(r["gap"] for r in gaps), uses=gaps
                    )
            base["solver"]["runtime_seconds"] = perf_counter() - started
            return base
        primal_ok = verify_solution(built.problem, solution).passed
        dual_ok = verify_dual(built.problem, solution)
        if not primal_ok or not dual_ok:
            base["solver"]["runtime_seconds"] = perf_counter() - started
            return base
        if tier is not None:
            locks.append((tier, solution.objective_value))
            base["stages"].append(
                dict(
                    tier=tier,
                    weighted_shortfall=solution.objective_value
                    * built.scale
                    * built.objective_factor,
                )
            )
    flows = [
        dict(
            source_id=sid,
            use_id=uid,
            nominal=float(solution.primal[idx] * built.scale),
            coverage=float(
                solution.primal[idx]
                * built.scale
                * (
                    1
                    - next(s.haircut_pct for s in request.configuration.sources if s.id == sid)
                    / 100
                )
            ),
        )
        for (sid, uid), idx in built.lanes.items()
        if solution.primal[idx] > 0
    ]
    used, covered, gaps, totals = summarize(request, flows)

    if lane_costs is not None:
        independently_costed = math.fsum(
            flow["nominal"]
            * (
                next(s.cost_bps for s in request.configuration.sources if s.id == flow["source_id"])
                + lane_costs.get((flow["source_id"], flow["use_id"]), 0.0)
            )
            / 10000
            for flow in flows
        )
        solver_cost = solution.objective_value * built.scale * built.objective_factor / 10000
        if not math.isclose(solver_cost, independently_costed, rel_tol=1e-9, abs_tol=0.0):
            base["solver"]["runtime_seconds"] = perf_counter() - started
            return base

    def marginal(row):
        entry = solution.row_marginals[row]
        return (entry[1] * built.objective_factor / 10000 or 0.0) if entry is not None else None

    base.update(
        status="optimal",
        flows=flows,
        totals=totals,
        sources=[
            dict(
                source_id=s.id,
                used=used[s.id],
                idle=s.amount - used[s.id],
                capacity=s.amount,
                shadow_price=marginal(built.source_rows[s.id]),
            )
            for s in sorted(request.configuration.sources, key=lambda s: s.id)
        ],
        uses=[
            dict(
                use_id=u.id,
                coverage=covered[u.id],
                shortfall=gaps[u.id],
                demand=u.amount,
                marginal_cost=marginal(built.use_rows[u.id]),
            )
            for u in sorted(request.configuration.uses, key=lambda u: u.id)
        ],
    )
    business_ok = verify_result(request, base)
    base["verification"] = dict(
        business_passed=business_ok, lp_primal_passed=primal_ok, lp_dual_passed=dual_ok
    )
    base["verified"] = business_ok and primal_ok and dual_ok
    if not base["verified"]:
        base.update(status="unverified", flows=[], sources=[], uses=[], totals=None)
    base["solver"].update(
        runtime_seconds=perf_counter() - started, version=solution.backend_version
    )
    return base
