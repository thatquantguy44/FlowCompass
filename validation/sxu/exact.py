"""Solver-free rational anchors; independent optimality arguments live in PROOFS.md."""

from fractions import Fraction as Q


def anchors(case_id):
    rates = dict(cheap=Q(10, 10000), backup=Q(100, 10000))
    principal = Q(100)
    cheap, backup = principal * rates["cheap"], principal * rates["backup"]
    common = [("base.status", "optimal")]
    if case_id == "MV-CASE-001":
        return common + [
            ("base.funding_cost_annual", cheap),
            ("timed.status", "optimal"),
            ("timed.funding_cost_annual", backup),
        ]
    if case_id == "MV-CASE-002":
        return common + [("timed.status", "optimal"), ("timed.funding_cost_annual", cheap)]
    if case_id == "MV-CASE-003":
        return [("base.status", "infeasible"), ("base.minimum_hard_gap", Q(100) - Q(90))]
    if case_id == "MV-CASE-004":
        remaining = Q(100) - Q(60)
        return common + [
            ("base.covered.HARD", Q(60)),
            ("base.covered.HIGH", remaining),
            ("base.covered.LOW", Q(0)),
            ("base.stages.2", (Q(80) - remaining) * Q(1)),
            ("base.stages.3", Q(80) * Q(1000000)),
        ]
    if case_id == "MV-CASE-005":
        return common + [
            ("base.entities.A.idle_nominal", Q(120) - Q(40)),
            ("base.gaps.B_PAY", Q(70) - Q(30)),
            ("permission.status", "optimal"),
            ("permission.shortfall", Q(0)),
        ]
    if case_id == "MV-CASE-006":
        result = list(common)
        for target in [0, 50, 100]:
            # Cheap reserved + cheap base draw + required backup reservation.
            cost = cheap + cheap + Q(target) * rates["backup"]
            result.extend(
                [
                    (f"frontier.{target}.status", "optimal"),
                    (f"frontier.{target}.total_cost_annual", cost),
                ]
            )
        return result
    if case_id == "MV-CASE-007":
        backup_reserve = Q(50) / Q(1, 2)
        return common + [
            ("frontier.50.status", "optimal"),
            ("frontier.50.reserved.B", backup_reserve),
            ("frontier.50.total_cost_annual", cheap + cheap + backup_reserve * rates["backup"]),
            ("frontier.100.status", "infeasible"),
        ]
    if case_id == "MV-CASE-008":
        return common + [
            ("base.coverage", principal),
            ("base.funding_cost_annual", principal * Q(100, 10000)),
        ]
    raise ValueError(f"No independent exact anchors for {case_id}")
