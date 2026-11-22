"""SXU v2: explicit lane economics, stable identities and independent checks."""

import copy

import pytest
from books import make_request, source

from sources_uses_api.contracts import (
    LaneCost,
    LaneSolveRequest,
    lane_configuration_hash,
    request_hash,
)
from sources_uses_api.optimizer import solve_request
from sources_uses_api.verification import verify_result


def make_v2(costs):
    base = make_request([source(), source("S2", cost_bps=300.0)]).model_dump(mode="json")
    config = make_request([source(), source("S2", cost_bps=300.0)]).configuration
    base.update(
        api_schema_version="2.0.0",
        lane_costs=costs,
        configuration_hash=lane_configuration_hash(
            config, [LaneCost.model_validate(c) for c in costs]
        ),
    )
    return LaneSolveRequest.model_validate(base)


def lane(source_id="S1", bps=50.0, provenance="user_input"):
    return {"source_id": source_id, "use_id": "U1", "cost_bps": bps, "provenance": provenance}


def test_v2_cost_affects_allocation_and_independently_reconciles():
    request = make_v2([lane()])
    result = solve_request(request)
    assert result["verified"] and result["model_version"] == "sxu-continuous-lp/2"
    assert result["flows"][0]["source_id"] == "S1"
    assert result["totals"]["funding_cost_annual"] == pytest.approx(0.9)
    assert result["totals"]["lane_cost_annual"] == pytest.approx(0.45)
    assert result["totals"]["objective_annual"] == pytest.approx(1.35)
    changed = copy.deepcopy(result)
    changed["totals"]["lane_cost_annual"] = 0
    assert not verify_result(request, changed)
    alternate = solve_request(make_v2([lane(bps=300.0)]))
    assert alternate["verified"] and alternate["flows"][0]["source_id"] == "S2"


def test_v2_hash_is_order_independent_but_binds_zero_and_provenance():
    a, b = lane(), lane("S2", 0.0)
    assert request_hash(make_v2([a, b])) == request_hash(make_v2([b, a]))
    assert request_hash(make_v2([a])) != request_hash(make_v2([a, b]))
    assert request_hash(make_v2([a])) != request_hash(make_v2([lane(provenance="sim")]))
    assert solve_request(make_v2([lane(provenance="sim")]))["source_mode"] == "MIXED"


@pytest.mark.parametrize("costs", [[lane(), lane()], [lane("missing")], [lane(bps=-1)]])
def test_invalid_lane_costs_fail_closed(costs):
    with pytest.raises(ValueError):
        make_v2(costs)


def test_mutated_v2_request_is_rejected_and_tiny_increment_is_not_silently_lost():
    request = make_v2([lane()])
    request.lane_costs[0].cost_bps = 51.0
    with pytest.raises(ValueError, match="hash"):
        solve_request(request)
    with pytest.raises(ValueError, match="numerical range"):
        solve_request(make_v2([lane(bps=1e-12)]))


def test_wrong_solver_objective_cannot_receive_a_verification_certificate(monkeypatch):
    from dataclasses import replace

    from sources_uses_api import optimizer

    original = optimizer.build_problem

    def incorrect(request, *args, **kwargs):
        built = original(request, *args, **kwargs)
        if kwargs.get("tier") is None and not kwargs.get("diagnostic"):
            wrong = built.problem.objective.copy()
            for index in built.lanes.values():
                wrong[index] = 0.0
            built.problem = replace(built.problem, objective=wrong)
        return built

    monkeypatch.setattr(optimizer, "build_problem", incorrect)
    result = optimizer.solve_request(make_v2([lane()]))
    assert not result["verified"] and result["flows"] == []


def test_wrong_unselected_lane_coefficient_fails_closed(monkeypatch):
    from dataclasses import replace

    from sources_uses_api import optimizer

    original = optimizer.build_problem

    def incorrect(request, *args, **kwargs):
        built = original(request, *args, **kwargs)
        if kwargs.get("tier") is None and not kwargs.get("diagnostic"):
            wrong = built.problem.objective.copy()
            wrong[built.lanes[("S2", "U1")]] *= 10
            built.problem = replace(built.problem, objective=wrong)
        return built

    monkeypatch.setattr(optimizer, "build_problem", incorrect)
    result = optimizer.solve_request(make_v2([lane(bps=300)]))
    assert not result["verified"] and result["flows"] == []


def test_business_verifier_independently_detects_a_shared_summarizer_error(monkeypatch):
    from sources_uses_api import optimizer, verification

    original = verification.summarize

    def incorrect(request, flows):
        used, covered, gaps, totals = original(request, flows)
        totals["objective_annual"] -= totals["lane_cost_annual"]
        totals["lane_cost_annual"] = 0.0
        return used, covered, gaps, totals

    monkeypatch.setattr(optimizer, "summarize", incorrect)
    monkeypatch.setattr(verification, "summarize", incorrect)
    result = optimizer.solve_request(make_v2([lane()]))
    assert not result["verified"] and result["flows"] == []


def test_nearly_equal_distinct_lane_coefficients_are_not_certified():
    with pytest.raises(ValueError, match="numerical range"):
        solve_request(make_v2([lane(bps=199.9999999)]))


@pytest.mark.parametrize("tier_stage", [False, True])
def test_misbuilt_source_capacity_is_never_certified(monkeypatch, tier_stage):
    from dataclasses import replace

    from books import use

    from sources_uses_api import optimizer

    base = make_request(
        [source(), source("S2", cost_bps=300.0)],
        [use(amount=90.0, policy="soft", shortfall_penalty_bps=100.0)],
    )
    costs = [lane()]
    payload = base.model_dump(mode="json")
    payload.update(
        api_schema_version="2.0.0",
        lane_costs=costs,
        configuration_hash=lane_configuration_hash(
            base.configuration, [LaneCost.model_validate(c) for c in costs]
        ),
    )
    request = LaneSolveRequest.model_validate(payload)
    original = optimizer.build_problem

    def incorrect(request, *args, **kwargs):
        built = original(request, *args, **kwargs)
        if (kwargs.get("tier") is not None) == tier_stage and not kwargs.get("diagnostic"):
            upper = built.problem.row_upper.copy()
            upper[built.source_rows["S1"]] = 0.0
            built.problem = replace(built.problem, row_upper=upper)
        return built

    monkeypatch.setattr(optimizer, "build_problem", incorrect)
    result = optimizer.solve_request(request)
    assert not result["verified"] and result["flows"] == []


def test_v2_business_verifier_checks_result_api_version():
    request = make_v2([lane()])
    result = solve_request(request)
    result["api_schema_version"] = "1.0.0"
    assert not verify_result(request, result)


def test_nearly_equal_haircut_adjusted_costs_are_not_certified():
    base = make_request([source(haircut_pct=49.99999999), source("S2", cost_bps=200.0)])
    payload = base.model_dump(mode="json")
    payload.update(
        api_schema_version="2.0.0",
        lane_costs=[],
        configuration_hash=lane_configuration_hash(base.configuration, []),
    )
    with pytest.raises(ValueError, match="numerical range"):
        solve_request(LaneSolveRequest.model_validate(payload))


@pytest.mark.parametrize("seed", range(12))
def test_v2_matches_independent_dense_lp(seed):
    import random

    from books import use
    from test_optimizer import oracle

    rng = random.Random(seed)
    sources = [
        source(
            f"S{i}",
            amount=float(rng.randint(20, 60)),
            cost_bps=float(rng.randint(20, 400)),
            haircut_pct=float(rng.randint(0, 15)),
        )
        for i in range(3)
    ]
    uses = [
        use(
            f"U{i}",
            amount=float(rng.randint(10, 40)),
            policy="soft",
            priority_tier=i + 1,
            shortfall_penalty_bps=float(rng.randint(50, 1000)),
        )
        for i in range(2)
    ]
    base = make_request(sources, uses)
    costs = [
        {
            "source_id": s["id"],
            "use_id": u["id"],
            "cost_bps": float(rng.randint(0, 100)),
            "provenance": "user_input",
        }
        for s in sources
        for u in uses
    ]
    payload = base.model_dump(mode="json")
    payload.update(
        api_schema_version="2.0.0",
        lane_costs=costs,
        configuration_hash=lane_configuration_hash(
            base.configuration, [LaneCost.model_validate(c) for c in costs]
        ),
    )
    result = solve_request(LaneSolveRequest.model_validate(payload))
    expected = oracle(base, {(row["source_id"], row["use_id"]): row["cost_bps"] for row in costs})
    assert result["verified"]
    assert result["totals"]["objective_annual"] == pytest.approx(expected, abs=1e-6)


def test_small_lane_and_objective_cannot_be_omitted_with_absolute_tolerance():
    import json
    from pathlib import Path

    path = (
        Path(__file__).resolve().parents[3]
        / "contracts/sources_uses/fixtures/lane-cost-v2-small.json"
    )
    vector = json.loads(path.read_text())
    request = LaneSolveRequest.model_validate(vector["request"])
    result = vector["result"]
    assert verify_result(request, result)
    result["totals"]["lane_cost_annual"] = 0.0
    result["totals"]["objective_annual"] = result["totals"]["funding_cost_annual"]
    assert not verify_result(request, result)
