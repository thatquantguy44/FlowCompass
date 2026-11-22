import copy
from datetime import date, timedelta

import pytest
from books import make_request, source
from pydantic import ValidationError
from test_analysis import example

from sources_uses_api.resilience import ResilienceRequest, resilience_hash, resilience_request


def scenario(ids=None, retained=0.0, horizon=1):
    payload = example()
    payload["context"]["sources"][0].update(
        maturity_date="2026-11-14", counterparty="Fictional Bank A"
    )
    return dict(
        api_schema_version="sxu-resilience/1",
        analysis_request=payload,
        horizon_days=horizon,
        retained_fraction=retained,
        source_ids=["S1"] if ids is None else ids,
    )


def test_ladder_and_nonroll_cost_match_hand_calculation():
    result = resilience_request(ResilienceRequest.model_validate(scenario()))
    report = result["resilience"]
    stress = report["scenario"]
    assert report["totals"]["capacity"] == pytest.approx(200.0)
    assert report["totals"]["unknown_maturity_capacity"] == pytest.approx(100.0)
    assert report["totals"]["unknown_counterparty_capacity"] == pytest.approx(100.0)
    assert report["sources"][0]["current_draw"] == pytest.approx(0.0)
    assert report["sources"][0]["proposed_draw"] == pytest.approx(90.0)
    assert report["sources"][0]["bucket"] == "NEXT_DAY"
    assert report["qualification"] == "INCOMPLETE"
    assert stress["mode"] == "NON_ROLL_WHAT_IF" and stress["affected_sources"] == ["S1"]
    assert stress["result"]["verified"]
    assert stress["result"]["totals"]["funding_cost_annual"] == pytest.approx(2.7)
    assert stress["funding_cost_change_annual"] == pytest.approx(1.8)


@pytest.mark.parametrize("fraction", [0.0, 0.25, 0.5, 1.0])
def test_scenario_equivalence_to_an_explicit_independent_book(fraction):
    original = scenario(retained=fraction)
    before = copy.deepcopy(original)
    result = resilience_request(ResilienceRequest.model_validate(original))["resilience"][
        "scenario"
    ]["result"]
    from sources_uses_api.optimizer import solve_request

    explicit = solve_request(
        make_request([source(amount=100.0 * fraction), source("S2", cost_bps=300.0)])
    )
    assert result["configuration_hash"] == explicit["configuration_hash"]
    assert result["totals"] == pytest.approx(explicit["totals"])
    assert original == before


def test_multiple_nonrolls_report_infeasibility_without_base_plan_substitution():
    payload = scenario(ids=["S1", "S2"], horizon=7)
    payload["analysis_request"]["context"]["sources"][1].update(
        maturity_date="2026-11-18", counterparty="Fictional Bank B"
    )
    report = resilience_request(ResilienceRequest.model_validate(payload))["resilience"]
    assert report["scenario"]["result"]["status"] == "infeasible"
    assert report["scenario"]["result"]["flows"] == []
    assert report["scenario"]["result"]["diagnostic"]["minimum_hard_gap"] == pytest.approx(90.0)


def test_unknown_maturity_is_not_assumed_to_roll_or_expire():
    report = resilience_request(ResilienceRequest.model_validate(scenario(ids=[])))["resilience"]
    assert report["scenario"] is None
    assert report["sources"][1]["bucket"] == "UNKNOWN"
    assert report["counterparties"][0]["counterparty"] is None
    with pytest.raises(ValidationError):
        ResilienceRequest.model_validate(scenario(ids=["S2"]))


def test_retention_one_is_equivalent_to_unchanged_base():
    report = resilience_request(ResilienceRequest.model_validate(scenario(retained=1.0)))
    assert (
        report["resilience"]["scenario"]["result"]["request_hash"]
        == report["base"]["solve"]["request_hash"]
    )
    assert report["resilience"]["scenario"]["funding_cost_change_annual"] == pytest.approx(0.0)


def test_cutoff_uses_asof_calendar_date_in_its_stated_offset():
    payload = scenario()
    payload["analysis_request"]["context"]["as_of"] = "2026-11-13T00:30:00+14:00"
    payload["analysis_request"]["context"]["baseline"]["as_of"] = "2026-11-13T00:30:00+14:00"
    report = resilience_request(ResilienceRequest.model_validate(payload))["resilience"]
    assert report["cutoff_date"] == "2026-11-14"
    assert report["sources"][0]["days_to_maturity"] == 1


def test_calendar_buckets_reconcile_to_each_source_and_total():
    offsets = [-1, 0, 1, 2, 7, 8, 30, 31]
    req = make_request([source(f"S{i}") for i in range(len(offsets))])
    payload = scenario(ids=[])
    payload["analysis_request"]["solve_request"] = req.model_dump(mode="json")
    context = payload["analysis_request"]["context"]
    context.update(configuration_hash=req.configuration_hash, compatibility=[], baseline=None)
    context["sources"] = [
        dict(
            source_id=f"S{i}",
            capacity=None,
            rate=None,
            maturity_date=str(date(2026, 11, 13) + timedelta(days=delta)),
            counterparty=None,
        )
        for i, delta in enumerate(offsets)
    ]
    report = resilience_request(ResilienceRequest.model_validate(payload))["resilience"]
    assert [row["bucket"] for row in report["sources"]] == [
        "PAST_DUE",
        "TODAY",
        "NEXT_DAY",
        "DAYS_2_7",
        "DAYS_2_7",
        "DAYS_8_30",
        "DAYS_8_30",
        "AFTER_30_DAYS",
    ]
    assert sum(row["capacity"] for row in report["ladder"]) == pytest.approx(
        report["totals"]["capacity"]
    )
    assert sum(row["proposed_draw"] for row in report["ladder"]) == pytest.approx(
        report["totals"]["proposed_draw"]
    )


def test_hash_binds_maturity_scenario_and_counterparty_but_not_order():
    a = scenario(ids=["S1"], horizon=7)
    b = copy.deepcopy(a)
    b["analysis_request"]["context"]["sources"].reverse()
    assert resilience_hash(ResilienceRequest.model_validate(a)) == resilience_hash(
        ResilienceRequest.model_validate(b)
    )
    b["retained_fraction"] = 0.5
    assert resilience_hash(ResilienceRequest.model_validate(a)) != resilience_hash(
        ResilienceRequest.model_validate(b)
    )


@pytest.mark.parametrize("change", ["unknown", "duplicate", "fraction", "horizon"])
def test_invalid_scenario_does_not_guess_a_policy(change):
    payload = scenario()
    if change == "unknown":
        payload["source_ids"] = ["UNKNOWN"]
    if change == "duplicate":
        payload["source_ids"] = ["S1", "S1"]
    if change == "fraction":
        payload["retained_fraction"] = 1.1
    if change == "horizon":
        payload["horizon_days"] = 2
    with pytest.raises(ValidationError):
        ResilienceRequest.model_validate(payload)


def test_boolean_horizon_is_not_coerced_to_one_day():
    payload = scenario()
    payload["horizon_days"] = True
    with pytest.raises(ValidationError):
        ResilienceRequest.model_validate(payload)


def test_tiny_positive_roll_retention_reports_numerical_limit():
    payload = scenario(retained=1e-12)
    with pytest.raises(ValueError, match="range"):
        resilience_request(ResilienceRequest.model_validate(payload))


def test_shared_fixture_and_published_schema_parity():
    import json
    from pathlib import Path

    root = Path(__file__).resolve().parents[3] / "contracts/sources_uses"
    for case in json.loads((root / "fixtures/resilience-vectors.json").read_text()):
        result = resilience_request(ResilienceRequest.model_validate(case["request"]))
        assert (
            result["resilience"]["resilience_hash"]
            == case["result"]["resilience"]["resilience_hash"]
        )
        assert result["resilience"]["sources"] == case["result"]["resilience"]["sources"]
        expected = case["result"]["resilience"]["scenario"]
        if expected is not None:
            actual = result["resilience"]["scenario"]
            assert actual["result"]["status"] == expected["result"]["status"]
            if actual["result"]["totals"] is not None:
                assert actual["result"]["totals"] == pytest.approx(expected["result"]["totals"])
    assert (
        json.loads((root / "resilience-request.schema.json").read_text())
        == ResilienceRequest.model_json_schema()
    )
