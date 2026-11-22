"""Lane-aware rollover keeps declared prices and verifies each fresh solve."""

import copy

import pytest
from pydantic import ValidationError
from test_lane_analysis import lane_example

from sources_uses_api.optimizer import solve_request
from sources_uses_api.resilience import LaneResilienceRequest, resilience_request, scenario_request


def lane_scenario(ids=None, retained=0.5):
    analysis = lane_example()
    analysis["context"]["sources"][0].update(maturity_date="2026-11-14", counterparty="Fictional A")
    return {
        "api_schema_version": "sxu-resilience/2",
        "analysis_request": analysis,
        "horizon_days": 1,
        "retained_fraction": retained,
        "source_ids": ["S1"] if ids is None else ids,
    }


def test_lane_aware_nonroll_reallocates_and_reconciles_all_cost_components():
    raw = lane_scenario()
    original = copy.deepcopy(raw)
    payload = LaneResilienceRequest.model_validate(raw)
    report = resilience_request(payload)
    scenario = report["resilience"]["scenario"]
    assert report["base"]["solve"]["totals"]["objective_annual"] == pytest.approx(1.35)
    assert scenario["result"]["totals"]["objective_annual"] == pytest.approx(1.95)
    assert scenario["funding_cost_change_annual"] == pytest.approx(0.8)
    assert scenario["lane_cost_change_annual"] == pytest.approx(-0.2)
    assert scenario["shortfall_penalty_change_annual"] == pytest.approx(0)
    assert scenario["objective_change_annual"] == pytest.approx(0.6)
    assert raw == original
    changed = scenario_request(payload)
    assert changed.lane_costs == payload.analysis_request.solve_request.lane_costs
    assert solve_request(changed)["totals"] == pytest.approx(scenario["result"]["totals"])


@pytest.mark.parametrize("fraction", [0.0, 0.25, 0.5, 1.0])
def test_scenario_equivalence_to_explicit_v2_book(fraction):
    from sources_uses_api.contracts import lane_configuration_hash

    payload = LaneResilienceRequest.model_validate(lane_scenario(retained=fraction))
    request = payload.analysis_request.solve_request.model_copy(deep=True)
    request.configuration.sources[0].amount *= fraction
    request.configuration_hash = lane_configuration_hash(request.configuration, request.lane_costs)
    expected = solve_request(request)
    actual = resilience_request(payload)["resilience"]["scenario"]["result"]
    assert actual["configuration_hash"] == expected["configuration_hash"]
    assert actual["totals"] == pytest.approx(expected["totals"])


def test_missing_maturity_does_not_trigger_a_scenario():
    raw = lane_scenario(ids=[])
    report = resilience_request(LaneResilienceRequest.model_validate(raw))["resilience"]
    assert report["scenario"] is None
    assert report["totals"]["unknown_maturity_capacity"] == 100
    raw["source_ids"] = ["S2"]
    with pytest.raises(ValidationError):
        LaneResilienceRequest.model_validate(raw)


def test_infeasible_scenario_never_reports_a_cost_delta():
    raw = lane_scenario(ids=["S1", "S2"], retained=0.0)
    raw["analysis_request"]["context"]["sources"][1].update(
        maturity_date="2026-11-14", counterparty="Fictional B"
    )
    scenario = resilience_request(LaneResilienceRequest.model_validate(raw))["resilience"][
        "scenario"
    ]
    assert scenario["result"]["status"] == "infeasible"
    assert scenario["result"]["flows"] == []
    assert all(
        scenario[key] is None
        for key in (
            "funding_cost_change_annual",
            "lane_cost_change_annual",
            "shortfall_penalty_change_annual",
            "objective_change_annual",
        )
    )


def test_published_v2_rollover_schema_matches_contract():
    import json
    from pathlib import Path

    path = (
        Path(__file__).resolve().parents[3]
        / "contracts/sources_uses/resilience-request-v2.schema.json"
    )
    assert json.loads(path.read_text()) == LaneResilienceRequest.model_json_schema()


def test_selected_source_after_cutoff_is_unchanged_and_no_cost_is_invented():
    raw = lane_scenario()
    raw["analysis_request"]["context"]["sources"][0]["maturity_date"] = "2026-12-01"
    result = resilience_request(LaneResilienceRequest.model_validate(raw))
    stress = result["resilience"]["scenario"]
    assert stress["affected_sources"] == []
    assert stress["result"]["request_hash"] == result["base"]["solve"]["request_hash"]
    assert stress["lane_cost_change_annual"] == pytest.approx(0)
    assert stress["objective_change_annual"] == pytest.approx(0)


def test_sim_lane_cost_keeps_sim_flag_in_rollover():
    from sources_uses_api.contracts import LaneCost, LaneSolveRequest, lane_configuration_hash

    raw = lane_scenario()
    solve = raw["analysis_request"]["solve_request"]
    source = LaneSolveRequest.model_validate(solve)
    solve["lane_costs"][0]["provenance"] = "sim"
    costs = [LaneCost.model_validate(item) for item in solve["lane_costs"]]
    digest = lane_configuration_hash(source.configuration, costs)
    solve["configuration_hash"] = digest
    raw["analysis_request"]["context"]["configuration_hash"] = digest
    raw["analysis_request"]["context"]["baseline"]["configuration_hash"] = digest
    result = resilience_request(LaneResilienceRequest.model_validate(raw))
    assert result["base"]["solve"]["source_mode"] == "MIXED"
    assert result["resilience"]["contains_sim"]
