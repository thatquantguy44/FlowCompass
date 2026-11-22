"""Independently reconstruct and check the complete bounded v2 LP formulation."""

import numpy as np


def verify_lane_formulation(request, built, locks, tier, *, diagnostic=False):
    """Check every lane, bound, coefficient, stage and row before certification."""
    try:
        c = request.configuration
        sources = sorted(c.sources, key=lambda row: row.id)
        uses = sorted(c.uses, key=lambda row: row.id)
        rules = {(row.source_id, row.use_id): row.status for row in c.compatibility}
        costs = {(row.source_id, row.use_id): row.cost_bps for row in request.lane_costs}
        pairs = [
            (s, u, i, j)
            for i, s in enumerate(sources)
            for j, u in enumerate(uses)
            if s.currency == u.currency and rules.get((s.id, u.id)) == "allowed"
        ]
        lanes = {(s.id, u.id): index + 1 for index, (s, u, _, _) in enumerate(pairs)}
        gap_uses = [(j, u) for j, u in enumerate(uses) if diagnostic or u.policy == "soft"]
        gaps = {u.id: len(lanes) + index + 1 for index, (_, u) in enumerate(gap_uses)}
        source_rows = {s.id: index for index, s in enumerate(sources)}
        use_rows = {u.id: len(sources) + index for index, u in enumerate(uses)}
        if (
            built.lanes != lanes
            or built.gaps != gaps
            or built.source_rows != source_rows
            or built.use_rows != use_rows
        ):
            return False
        scale = max([1.0, *(u.amount for u in uses)])

        def penalty_factor(selected):
            return (
                max(
                    [
                        u.shortfall_penalty_bps
                        for u in uses
                        if u.policy == "soft" and u.priority_tier == selected
                    ],
                    default=0.0,
                )
                or 1.0
            )

        factor = (
            1.0
            if diagnostic
            else penalty_factor(tier)
            if tier is not None
            else max(
                [s.cost_bps + costs.get((s.id, u.id), 0.0) for s, u, _, _ in pairs], default=0.0
            )
            or 1.0
        )
        if built.scale != scale or built.objective_factor != factor:
            return False
        nvars = 1 + len(lanes) + len(gaps)
        nrows = len(sources) + len(uses) + len(locks)
        objective = np.zeros(nvars)
        variable_lower = np.zeros(nvars)
        variable_upper = np.zeros(nvars)
        variable_names = ["zero"]
        for source, use, i, j in pairs:
            idx = lanes[source.id, use.id]
            variable_names.append(f"flow:{i}:{j}")
            variable_upper[idx] = (
                min(
                    [
                        2 * max(source.amount, 1.0),
                        *[v for v in (source.maximum, use.maximum) if v is not None],
                    ]
                )
                / scale
            )
            if tier is None and not diagnostic:
                objective[idx] = (source.cost_bps + costs.get((source.id, use.id), 0.0)) / factor
        for j, use in gap_uses:
            idx = gaps[use.id]
            variable_names.append(f"gap:{j}")
            variable_upper[idx] = use.amount / scale
            objective[idx] = (
                float(use.policy == "hard")
                if diagnostic
                else use.shortfall_penalty_bps / factor
                if tier == use.priority_tier
                else 0.0
            )
        matrix = np.zeros((nrows, nvars))
        lower, upper = np.full(nrows, -np.inf), np.full(nrows, np.inf)
        row_names = []
        for i, source in enumerate(sources):
            row_names.append(f"capacity:{i}")
            upper[i] = source.amount / scale
            for s, u, _, _ in pairs:
                if s.id == source.id:
                    matrix[i, lanes[s.id, u.id]] = 1.0
        for j, use in enumerate(uses):
            row = len(sources) + j
            row_names.append(f"coverage:{j}")
            lower[row] = upper[row] = use.amount / scale
            for source, candidate, _, _ in pairs:
                if candidate.id == use.id:
                    matrix[row, lanes[source.id, candidate.id]] = 1 - source.haircut_pct / 100
            if use.id in gaps:
                matrix[row, gaps[use.id]] = 1.0
        for offset, (locked_tier, target) in enumerate(locks):
            row = len(sources) + len(uses) + offset
            row_names.append(f"fixed-tier:{locked_tier}")
            lower[row] = upper[row] = target
            for use in uses:
                if use.policy == "soft" and use.priority_tier == locked_tier:
                    matrix[row, gaps[use.id]] = use.shortfall_penalty_bps / penalty_factor(
                        locked_tier
                    )
        problem = built.problem
        return (
            problem.objective_sense == "minimize"
            and tuple(variable_names) == problem.variable_names
            and tuple(row_names) == problem.row_names
            and problem.variable_integrality == (0,) * nvars
            and np.array_equal(problem.objective, objective)
            and np.array_equal(problem.variable_lower, variable_lower)
            and np.array_equal(problem.variable_upper, variable_upper)
            and np.array_equal(problem.row_lower, lower)
            and np.array_equal(problem.row_upper, upper)
            and np.array_equal(problem.matrix.toarray(), matrix)
        )
    except (AttributeError, IndexError, KeyError, TypeError, ValueError, OverflowError):
        return False
