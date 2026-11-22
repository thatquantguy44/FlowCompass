import copy

import pytest
from books import make_request, source
from pydantic import ValidationError

from sources_uses_api.analysis import AnalysisRequest, analysis_hash, analyze_request


def example():
    request = make_request([source(), source("S2", cost_bps=300.0)])
    e = dict(
        origin="Fictional test ledger",
        effective_at="2026-11-13T11:00:00Z",
        captured_at="2026-11-13T12:00:00Z",
        expires_at="2026-11-14T13:00:00Z",
        reconciliation="RECONCILED",
        provenance="user_input",
    )
    context = dict(
        schema_version="sxu-context/1",
        configuration_hash=request.configuration_hash,
        as_of="2026-11-13T13:00:00Z",
        horizon_days=30,
        sources=[
            dict(
                source_id=s.id,
                capacity=copy.deepcopy(e),
                rate=copy.deepcopy(e),
                maturity_date=None,
                counterparty=None,
            )
            for s in request.configuration.sources
        ],
        uses=[dict(use_id="U1", obligation=copy.deepcopy(e))],
        compatibility=[
            dict(source_id=s.id, use_id="U1", evidence=copy.deepcopy(e))
            for s in request.configuration.sources
        ],
        baseline=dict(
            configuration_hash=request.configuration_hash,
            as_of="2026-11-13T13:00:00Z",
            currency="USD",
            flows=[dict(source_id="S2", use_id="U1", nominal=90.0)],
            movement_cost_bps=1.0,
        ),
    )
    return dict(
        api_schema_version="sxu-analysis/1",
        solve_request=request.model_dump(mode="json"),
        context=context,
    )


def test_comparison_matches_hand_calculated_cost_and_movements():
    result = analyze_request(AnalysisRequest.model_validate(example()))
    report = result["analysis"]
    assert report["evidence_summary"] == "ALL_REPORTED_ORIGIN_UNVERIFIED"
    assert report["comparison"]["status"] == "COMPARABLE"
    assert report["comparison"]["baseline_cost_annual"] == pytest.approx(2.7)
    assert report["comparison"]["proposed_cost_annual"] == pytest.approx(0.9)
    assert report["comparison"]["movement_nominal"] == pytest.approx(180.0)
    assert report["comparison"]["movement_cost"] == pytest.approx(0.018)
    assert report["comparison"]["net_savings_horizon"] == pytest.approx(
        (2.7 - 0.9) * 30 / 365 - 0.018
    )
    assert report["origin_authenticated"] is False


@pytest.mark.parametrize(
    "change,status",
    [
        ({"captured_at": None}, "MISSING"),
        ({"effective_at": "2026-11-14T00:00:00Z"}, "FUTURE"),
        ({"expires_at": "2026-11-13T13:00:00Z"}, "EXPIRED"),
        ({"reconciliation": "CONFLICT"}, "CONFLICT"),
        ({"reconciliation": "UNRECONCILED"}, "UNRECONCILED"),
        ({"provenance": "sim"}, "SIM"),
    ],
)
def test_evidence_states_are_explicit(change, status):
    payload = example()
    payload["context"]["sources"][0]["capacity"].update(change)
    report = analyze_request(AnalysisRequest.model_validate(payload))["analysis"]
    assert report["evidence"][0]["status"] == status
    assert report["evidence_summary"] == "INCOMPLETE_OR_CONFLICTING"


def test_legacy_configuration_can_be_analyzed_with_explicit_unknowns():
    payload = example()
    payload["context"].update(sources=[], uses=[], compatibility=[], baseline=None)
    report = analyze_request(AnalysisRequest.model_validate(payload))["analysis"]
    assert all(e["status"] == "MISSING" for e in report["evidence"])
    assert report["comparison"]["status"] == "NO_BASELINE"
    assert report["comparison"]["net_savings_horizon"] is None


@pytest.mark.parametrize(
    "field,value",
    [("currency", "EUR"), ("as_of", "2026-11-12T13:00:00Z"), ("configuration_hash", "0" * 64)],
)
def test_incomparable_baseline_never_claims_savings(field, value):
    payload = example()
    payload["context"]["baseline"][field] = value
    comparison = analyze_request(AnalysisRequest.model_validate(payload))["analysis"]["comparison"]
    assert comparison["status"] == "INVALID_BASELINE"
    assert comparison["net_savings_horizon"] is None


def test_invalid_baseline_constraints_and_unknown_movement_cost():
    payload = example()
    payload["context"]["baseline"]["flows"][0]["nominal"] = 190.0
    assert (
        analyze_request(AnalysisRequest.model_validate(payload))["analysis"]["comparison"]["status"]
        == "INVALID_BASELINE"
    )
    payload = example()
    payload["context"]["baseline"]["movement_cost_bps"] = None
    comparison = analyze_request(AnalysisRequest.model_validate(payload))["analysis"]["comparison"]
    assert comparison["status"] == "COMPARABLE" and comparison["movement_cost"] is None
    assert comparison["net_savings_horizon"] is None


def test_evidence_hash_changes_on_any_metadata_change_and_ignores_order():
    a = example()
    b = copy.deepcopy(a)
    b["context"]["sources"].reverse()
    assert analysis_hash(AnalysisRequest.model_validate(a)) == analysis_hash(
        AnalysisRequest.model_validate(b)
    )
    b["context"]["sources"][0]["rate"]["captured_at"] = "2026-11-13T12:01:00Z"
    assert analysis_hash(AnalysisRequest.model_validate(a)) != analysis_hash(
        AnalysisRequest.model_validate(b)
    )


@pytest.mark.parametrize("change", ["duplicate", "unknown", "date", "binding"])
def test_ambiguous_metadata_or_bad_dates_fail_closed(change):
    payload = example()
    if change == "duplicate":
        payload["context"]["sources"].append(payload["context"]["sources"][0])
    if change == "unknown":
        payload["context"]["sources"][0]["source_id"] = "UNKNOWN"
    if change == "date":
        payload["context"]["as_of"] = "2026-02-30T13:00:00Z"
    if change == "binding":
        payload["context"]["configuration_hash"] = "0" * 64
    with pytest.raises(ValidationError):
        AnalysisRequest.model_validate(payload)


def test_invalid_offset_is_not_normalized_into_another_time():
    payload = example()
    payload["context"]["as_of"] = "2026-11-13T13:00:00+01:60"
    with pytest.raises(ValidationError):
        AnalysisRequest.model_validate(payload)


def test_conflicting_sim_evidence_preserves_its_sim_flag():
    payload = example()
    payload["context"]["sources"][0]["capacity"].update(provenance="sim", reconciliation="CONFLICT")
    report = analyze_request(AnalysisRequest.model_validate(payload))["analysis"]
    assert report["contains_sim"] is True
    assert report["evidence"][0]["status"] == "CONFLICT"


def test_unbounded_movement_fee_is_rejected():
    payload = example()
    payload["context"]["baseline"]["movement_cost_bps"] = 1e308
    with pytest.raises(ValidationError):
        AnalysisRequest.model_validate(payload)


def test_contradictory_evidence_interval_is_conflicting():
    payload = example()
    payload["context"]["sources"][0]["capacity"]["expires_at"] = "2026-11-13T10:00:00Z"
    report = analyze_request(AnalysisRequest.model_validate(payload))["analysis"]
    assert report["evidence"][0]["status"] == "CONFLICT"


def test_shared_invalid_timestamps_are_rejected_and_published_schemas_match():
    import json
    from pathlib import Path

    from sources_uses_api.analysis_contracts import AnalysisContext

    root = Path(__file__).resolve().parents[3] / "contracts/sources_uses"
    for payload in json.loads((root / "fixtures/analysis-invalid-vectors.json").read_text()):
        with pytest.raises(ValidationError):
            AnalysisRequest.model_validate(payload)
    assert (
        json.loads((root / "analysis-context.schema.json").read_text())
        == AnalysisContext.model_json_schema()
    )
    assert (
        json.loads((root / "analysis-request.schema.json").read_text())
        == AnalysisRequest.model_json_schema()
    )
