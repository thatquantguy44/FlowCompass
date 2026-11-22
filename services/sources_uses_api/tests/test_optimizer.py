import copy
import random

import pytest
from books import make_request, source, use
from scipy.optimize import linprog

from sources_uses_api.optimizer import solve_request
from sources_uses_api.verification import verify_result


def oracle(request, lane_costs=None):
    """Independent dense, native-unit LP; never calls product builder/verifier."""
    c = request.configuration
    allowed = {(r.source_id, r.use_id) for r in c.compatibility if r.status == "allowed"}
    lanes = [(s, u) for s in c.sources for u in c.uses if (s.id, u.id) in allowed]
    soft = [u for u in c.uses if u.policy == "soft"]
    n = len(lanes) + len(soft)
    if not n:
        return None
    a = [[float(s.id == owner.id) for s, _ in lanes] + [0.0] * len(soft) for owner in c.sources]
    b = [s.amount for s in c.sources]
    eq = [
        [(1 - s.haircut_pct / 100) if u.id == need.id else 0.0 for s, u in lanes]
        + [float(u.id == need.id) for u in soft]
        for need in c.uses
    ]
    rhs = [u.amount for u in c.uses]
    bounds = [
        (0, min([x for x in (s.maximum, u.maximum) if x is not None], default=None))
        for s, u in lanes
    ] + [(0, u.amount) for u in soft]
    for tier in sorted({u.priority_tier for u in soft}):
        objective = [0.0] * len(lanes) + [
            u.shortfall_penalty_bps if u.priority_tier == tier else 0.0 for u in soft
        ]
        result = linprog(
            objective, A_ub=a, b_ub=b, A_eq=eq, b_eq=rhs, bounds=bounds, method="highs"
        )
        if not result.success:
            return None
        if any(objective):
            eq.append(objective)
            rhs.append(result.fun)
    lane_costs = lane_costs or {}
    costs = [(s.cost_bps + lane_costs.get((s.id, u.id), 0.0)) / 10000 for s, u in lanes] + [
        u.shortfall_penalty_bps / 10000 for u in soft
    ]
    result = linprog(costs, A_ub=a, b_ub=b, A_eq=eq, b_eq=rhs, bounds=bounds, method="highs")
    return result.fun if result.success else None


def test_haircut_nominal_and_cost_hand_oracle():
    req = make_request([source(haircut_pct=10.0)])
    result = solve_request(req)
    assert result["status"] == "optimal" and result["verified"]
    assert result["flows"][0]["nominal"] == pytest.approx(100.0)
    assert result["flows"][0]["coverage"] == pytest.approx(90.0)
    assert result["totals"]["objective_annual"] == pytest.approx(1.0)
    assert result["totals"]["internalization_rate"] == pytest.approx(1.0)
    assert result["verification"]["lp_dual_passed"]


def test_priority_cannot_be_bought_by_lower_tier_economics():
    req = make_request(
        uses=[
            use("U1", amount=80.0, policy="soft", shortfall_penalty_bps=1.0),
            use("U2", amount=80.0, policy="soft", priority_tier=2, shortfall_penalty_bps=1e6),
        ]
    )
    result = solve_request(req)
    assert result["uses"][0]["shortfall"] == pytest.approx(0.0, abs=1e-6)
    assert result["uses"][1]["shortfall"] == pytest.approx(60.0)
    assert result["totals"]["objective_annual"] == pytest.approx(oracle(req))


def test_hard_infeasible_has_diagnostic_and_no_allocation():
    result = solve_request(make_request([source(amount=80.0)]))
    assert result["status"] == "infeasible" and not result["verified"]
    assert result["flows"] == [] and result["totals"] is None
    assert result["diagnostic"]["minimum_hard_gap"] == pytest.approx(10.0)


def test_no_allowed_lane_does_not_invent_authority():
    result = solve_request(make_request(rules=[]))
    assert result["status"] == "infeasible"
    assert result["diagnostic"]["minimum_hard_gap"] == pytest.approx(90.0)


@pytest.mark.parametrize("field", ["minimum", "lot_size"])
def test_discrete_rules_are_explicitly_rejected(field):
    with pytest.raises(ValueError, match="MIP"):
        solve_request(make_request([source(**{field: 10.0})]))


def test_maximum_ticket_and_unclassified_internality():
    req = make_request(
        [source(maximum=30.0), source("S2", cost_bps=300.0, internality="unclassified")]
    )
    result = solve_request(req)
    assert result["sources"][0]["used"] == pytest.approx(30.0)
    assert result["totals"]["internalization_rate"] is None
    assert result["totals"]["unclassified_coverage"] == pytest.approx(60.0)


@pytest.mark.parametrize("change", ["flow", "cost", "coverage", "source", "tier"])
def test_independent_business_verifier_rejects_tampering(change):
    req = make_request(uses=[use(policy="soft")])
    result = solve_request(req)
    changed = copy.deepcopy(result)
    if change == "flow":
        changed["flows"][0]["nominal"] += 10.0
    if change == "cost":
        changed["totals"]["funding_cost_annual"] += 1.0
    if change == "coverage":
        changed["flows"][0]["coverage"] += 1.0
    if change == "source":
        changed["flows"][0]["source_id"] = "UNKNOWN"
    if change == "tier":
        changed["stages"][0]["weighted_shortfall"] += 1.0
    assert not verify_result(req, changed)


def test_final_stage_dual_matches_capacity_perturbation():
    req = make_request([source(), source("S2", cost_bps=300.0)], [use(amount=150.0)])
    result = solve_request(req)
    changed = solve_request(
        make_request([source(amount=101.0), source("S2", cost_bps=300.0)], [use(amount=150.0)])
    )
    assert changed["totals"]["objective_annual"] - result["totals"][
        "objective_annual"
    ] == pytest.approx(result["sources"][0]["shadow_price"])


@pytest.mark.parametrize("seed", range(20))
def test_dense_oracle_equivalence_and_permutation(seed):
    rng = random.Random(seed)
    sources = [
        source(
            f"S{i}",
            amount=float(rng.randint(10, 30)),
            cost_bps=float(rng.randint(5, 300)),
            haircut_pct=float(rng.randint(0, 20)),
        )
        for i in range(3)
    ]
    uses = [
        use(
            f"U{i}",
            amount=float(rng.randint(5, 30)),
            policy="soft",
            priority_tier=i + 1,
            shortfall_penalty_bps=float(rng.randint(1, 1000)),
        )
        for i in range(3)
    ]
    req = make_request(sources, uses)
    result = solve_request(req)
    assert result["verified"]
    assert result["totals"]["objective_annual"] == pytest.approx(oracle(req), abs=1e-6)
    reverse = solve_request(make_request(list(reversed(sources)), list(reversed(uses))))
    assert reverse["request_hash"] == result["request_hash"]
    assert reverse["totals"] == pytest.approx(result["totals"])


def test_scale_equivalence_and_no_hidden_cost_components():
    base = solve_request(make_request())
    scaled = solve_request(make_request([source(amount=1e8)], [use(amount=9e7)]))
    assert scaled["totals"]["objective_annual"] == pytest.approx(
        base["totals"]["objective_annual"] * 1e6
    )
    assert scaled["flows"][0]["coverage"] == pytest.approx(9e7)


def test_published_cross_language_fixtures_reproduce_the_live_model():
    import json
    from pathlib import Path

    from sources_uses_api.contracts import SolveRequest

    vectors = json.loads(
        (
            Path(__file__).resolve().parents[3]
            / "contracts/sources_uses/fixtures/solver-vectors.json"
        ).read_text()
    )
    for case in vectors:
        result = solve_request(SolveRequest.model_validate(case["request"]))
        expected = case["result"]
        assert result["status"] == expected["status"]
        assert result["request_hash"] == expected["request_hash"]
        if expected["totals"] is not None:
            assert result["totals"] == pytest.approx(expected["totals"])
            for actual, target in zip(result["flows"], expected["flows"], strict=True):
                assert actual["source_id"] == target["source_id"]
                assert actual["use_id"] == target["use_id"]
                assert actual["nominal"] == pytest.approx(target["nominal"], abs=1e-7)
                assert actual["coverage"] == pytest.approx(target["coverage"], abs=1e-7)


@pytest.mark.parametrize("demand", [1000.0, 1.0, 0.01])
def test_large_unused_capacity_cannot_make_hard_obligations_disappear(demand):
    result = solve_request(make_request([source(amount=1e12)], [use(amount=demand)]))
    assert result["verified"] and result["status"] == "optimal"
    assert result["totals"]["coverage"] == pytest.approx(demand, rel=1e-9)
    assert result["totals"]["shortfall"] == pytest.approx(0.0, abs=1e-9)


def test_small_positive_tier_weight_still_requires_its_attainable_optimum():
    result = solve_request(
        make_request(
            [source(amount=1e12)], [use(amount=1e12, policy="soft", shortfall_penalty_bps=1e-9)]
        )
    )
    assert result["verified"] and result["totals"]["shortfall"] == pytest.approx(0.0)


def test_unsupported_coefficient_range_is_rejected_explicitly():
    with pytest.raises(ValueError, match="range"):
        solve_request(make_request([source(cost_bps=1e-12), source("S2", cost_bps=1e7)]))


def test_tiny_economic_cost_cannot_outbid_free_funding():
    result = solve_request(
        make_request(
            [source(cost_bps=0.0, amount=1e12), source("S2", cost_bps=1e-9, amount=1e12)],
            [use(amount=1e12)],
        )
    )
    assert result["verified"]
    assert result["sources"][0]["used"] == pytest.approx(1e12)
    assert result["totals"]["funding_cost_annual"] == pytest.approx(0.0)


def test_mixed_scale_priority_row_loss_is_rejected_instead_of_certified():
    with pytest.raises(ValueError, match="range"):
        solve_request(
            make_request(
                [source(amount=1e12)],
                [
                    use("U1", amount=1000.0, policy="soft", shortfall_penalty_bps=1e-12),
                    use("U2", amount=1e12 - 1000.0),
                ],
            )
        )


def test_near_total_haircut_is_rejected_instead_of_false_infeasibility():
    with pytest.raises(ValueError, match="range"):
        solve_request(make_request([source(amount=1e12, haircut_pct=99.9999999)]))


def test_sub_resolution_positive_obligations_are_explicitly_rejected():
    with pytest.raises(ValueError, match="range"):
        solve_request(make_request(uses=[use(amount=1e-18)]))
