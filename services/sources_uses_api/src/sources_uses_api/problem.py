"""Bounded continuous LP, expressed with the shared sparse optimization core."""

from dataclasses import dataclass

import numpy as np
from optimization_core.builder import SparseProblemBuilder
from optimization_core.model import LinearProblem

from sources_uses_api.compatibility import effective_matrix
from sources_uses_api.contracts import LaneSolveRequest, SolveRequest


@dataclass
class BuiltProblem:
    problem: LinearProblem
    lanes: dict[tuple[str, str], int]
    gaps: dict[str, int]
    source_rows: dict[str, int]
    use_rows: dict[str, int]
    scale: float
    objective_factor: float


def validate_model_input(request: SolveRequest):
    c = request.configuration
    if not 1 <= len(c.sources) <= 50 or not 1 <= len(c.uses) <= 50:
        raise ValueError("Select 1–50 sources and 1–50 uses.")
    if len({u.priority_tier for u in c.uses}) > 20:
        raise ValueError("At most 20 priority tiers are supported.")
    for record in [*c.sources, *c.uses]:
        if (record.minimum or 0) > 0 or (record.lot_size or 0) > 0:
            raise ValueError("MIP required for positive minimum tickets or lot sizes.")
        if record.amount > 1e12:
            raise ValueError("Record amounts exceed the supported numerical range.")
    if any(s.cost_bps > 1e7 for s in c.sources) or any(
        u.shortfall_penalty_bps > 1e7 for u in c.uses
    ):
        raise ValueError("Cost coefficients exceed the supported numerical range.")

    if isinstance(request, LaneSolveRequest):
        LaneSolveRequest.model_validate(request.model_dump(mode="json"))
        lane_costs = {(row.source_id, row.use_id): row.cost_bps for row in request.lane_costs}
        sources = {source.id: source for source in c.sources}
        allowed = [
            (row["source_id"], row["use_id"]) for row in effective_matrix(c) if row["allowed"]
        ]
        coefficients = [
            sources[source].cost_bps + lane_costs.get((source, use), 0.0) for source, use in allowed
        ]
        positive = [value for value in coefficients if value > 0]
        if any(value > 1e7 for value in coefficients) or (
            positive and min(positive) / max(positive) < 1e-6
        ):
            raise ValueError("Combined lane coefficients exceed the supported numerical range.")
        distinct = sorted(set(coefficients))
        if any(
            0 < right - left < max(abs(right), abs(left)) * 1e-6
            for left, right in zip(distinct, distinct[1:], strict=False)
        ):
            raise ValueError("Distinct lane coefficients exceed the supported numerical range.")
        effective = sorted(
            set(
                (sources[source].cost_bps + lane_costs.get((source, use), 0.0))
                / (1 - sources[source].haircut_pct / 100)
                for source, use in allowed
                if sources[source].haircut_pct < 100
            )
        )
        if any(
            0 < right - left < max(abs(right), abs(left)) * 1e-6
            for left, right in zip(effective, effective[1:], strict=False)
        ):
            raise ValueError("Haircut-adjusted lane costs exceed the supported numerical range.")
        for row in request.lane_costs:
            combined = sources[row.source_id].cost_bps + row.cost_bps
            if row.cost_bps > 0 and row.cost_bps / combined < 1e-6:
                raise ValueError("Lane increment exceeds the supported numerical range.")

    demands = [u.amount for u in c.uses if u.amount > 0]
    if demands and (min(demands) < 1e-6 or min(demands) / max(demands) < 1e-6):
        raise ValueError("Obligation amounts exceed the supported numerical range.")
    for source in c.sources:
        coverage_factor = 1 - source.haircut_pct / 100
        if 0 < coverage_factor < 1e-6:
            raise ValueError(
                "Nonzero haircut coverage factor exceeds the supported numerical range."
            )
        relevant_capacity = min(source.amount, sum(demands) / (coverage_factor or 1))
        if relevant_capacity > 0 and relevant_capacity / max([1.0, *demands]) < 1e-6:
            raise ValueError(
                "Source capacity exceeds the supported numerical range relative to demand."
            )
    for tier in {u.priority_tier for u in c.uses}:
        contributions = [
            u.amount * u.shortfall_penalty_bps
            for u in c.uses
            if u.policy == "soft"
            and u.priority_tier == tier
            and u.amount * u.shortfall_penalty_bps > 0
        ]
        if contributions and min(contributions) / max(contributions) < 1e-6:
            raise ValueError("Weighted priority amounts exceed the supported numerical range.")

    groups = [[s.cost_bps for s in c.sources]] + [
        [u.shortfall_penalty_bps for u in c.uses if u.policy == "soft" and u.priority_tier == tier]
        for tier in {u.priority_tier for u in c.uses}
    ]
    for values in groups:
        positive = [v for v in values if v > 0]
        if positive and min(positive) / max(positive) < 1e-6:
            raise ValueError("Cost/priority coefficient range is not supported by this LP.")


def tier_factor(uses, tier):
    return (
        max(
            [
                u.shortfall_penalty_bps
                for u in uses
                if u.policy == "soft" and u.priority_tier == tier
            ],
            default=0.0,
        )
        or 1.0
    )


def build_problem(request: SolveRequest, locks=(), tier=None, diagnostic=False, lane_costs=None):
    c = request.configuration
    sources = sorted(c.sources, key=lambda s: s.id)
    uses = sorted(c.uses, key=lambda u: u.id)
    scale = max([1.0, *[u.amount for u in uses]])
    experimental_costs = lane_costs is not None
    lane_costs = lane_costs or {}
    allowed = {(p["source_id"], p["use_id"]) for p in effective_matrix(c) if p["allowed"]}
    factor = (
        1.0
        if diagnostic
        else tier_factor(uses, tier)
        if tier is not None
        else max(
            [
                s.cost_bps + lane_costs.get((s.id, u.id), 0.0)
                for s in sources
                for u in uses
                if (s.id, u.id) in allowed
            ]
            if experimental_costs
            else [s.cost_bps for s in sources],
            default=0.0,
        )
        or 1.0
    )
    builder = SparseProblemBuilder()
    builder.add_variable("zero", upper=0.0)
    lanes, gaps, source_rows, use_rows = {}, {}, {}, {}
    for i, s in enumerate(sources):
        for j, u in enumerate(uses):
            if (s.id, u.id) not in allowed:
                continue
            maximum = min(
                [2 * max(s.amount, 1.0), *[v for v in (s.maximum, u.maximum) if v is not None]]
            )
            lanes[s.id, u.id] = builder.add_variable(
                f"flow:{i}:{j}",
                upper=maximum / scale,
                objective=(s.cost_bps + lane_costs.get((s.id, u.id), 0.0)) / factor
                if tier is None and not diagnostic
                else 0.0,
            )
    for j, u in enumerate(uses):
        if diagnostic or u.policy == "soft":
            cost = (
                float(u.policy == "hard")
                if diagnostic
                else u.shortfall_penalty_bps / factor
                if tier == u.priority_tier
                else 0.0
            )
            gaps[u.id] = builder.add_variable(f"gap:{j}", upper=u.amount / scale, objective=cost)
    for i, s in enumerate(sources):
        source_rows[s.id] = builder.add_row(
            f"capacity:{i}",
            {idx: 1.0 for (sid, _), idx in lanes.items() if sid == s.id},
            upper=s.amount / scale,
        )
    for j, u in enumerate(uses):
        row = {
            idx: 1 - s.haircut_pct / 100
            for s in sources
            if (idx := lanes.get((s.id, u.id))) is not None
        }
        if u.id in gaps:
            row[gaps[u.id]] = 1.0
        use_rows[u.id] = builder.add_row(
            f"coverage:{j}", row, lower=u.amount / scale, upper=u.amount / scale
        )
    for locked_tier, target in locks:
        builder.add_row(
            f"fixed-tier:{locked_tier}",
            {
                gaps[u.id]: u.shortfall_penalty_bps / tier_factor(uses, locked_tier)
                for u in uses
                if u.policy == "soft" and u.priority_tier == locked_tier
            },
            lower=target,
            upper=target,
        )
    return BuiltProblem(builder.build(), lanes, gaps, source_rows, use_rows, scale, factor)


def verify_dual(problem, solution):
    """KKT/strong-duality check using original ranged rows and recovered bound duals."""
    if solution.primal is None or len(solution.row_marginals) != len(problem.row_names):
        return False
    y = np.zeros(len(problem.row_names))
    dual = 0.0
    for i, entry in enumerate(solution.row_marginals):
        if entry is None:
            continue
        side, value = entry
        if (
            not np.isfinite(value)
            or (side == "upper" and value > 0)
            or (side == "lower" and value < 0)
        ):
            return False
        rhs = problem.row_lower[i] if side in ("lower", "equality") else problem.row_upper[i]
        if not np.isfinite(rhs):
            return False
        y[i] = value
        dual += value * rhs
    reduced = problem.objective - np.asarray(problem.matrix.T @ y).reshape(-1)
    bounds = np.where(reduced >= 0, problem.variable_lower, problem.variable_upper)
    active = reduced != 0
    if np.any(~np.isfinite(bounds[active])):
        return False
    dual += float(reduced[active] @ bounds[active])
    primal = float(problem.objective @ solution.primal)
    return bool(abs(primal - dual) <= 1e-7 * max(1.0, abs(primal), abs(dual)))
