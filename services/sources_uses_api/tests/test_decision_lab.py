"""Analytical independent oracles for timing, ring fences and shared reservation frontiers."""
import copy

import pytest
from books import make_request, source, use

from sources_uses_api.canonical import canonical_hash
from sources_uses_api.decision import decision_request
from sources_uses_api.decision_contracts import DecisionRequest
from sources_uses_api.reserve_frontier import verify_reservation_point

AS_OF = "2026-11-27T09:00:00Z"

def evidence():
    return dict(origin="Fictional timing", effective_at=AS_OF, captured_at=AS_OF, expires_at="2026-11-28T00:00:00Z", reconciliation="RECONCILED", provenance="sim")

def envelope(request, **changes):
    return DecisionRequest.model_validate({**dict(schema_version="sxu-decision-lab/1", solve_request=request.model_dump(mode="json"), as_of=AS_OF, timing=None, permission_changes=[], frontier=None), **changes})

def timed_book():
    request = make_request([source("CHEAP", cost_bps=10), source("EARLY", cost_bps=100)], [use(amount=90)])
    timing = dict(schema_version="sxu-timing-constraints/1", as_of=AS_OF,
        sources=[dict(source_id=s.id, instruction_at=AS_OF, available_at="2026-11-27T13:00:00Z" if s.id == "CHEAP" else "2026-11-27T11:00:00Z", cutoff_at="2026-11-27T10:00:00Z", time_to_cash_minutes=0, calendar="OPEN", evidence=evidence()) for s in request.configuration.sources],
        uses=[dict(use_id="U1", deadline_at="2026-11-27T12:00:00Z", evidence=evidence())])
    return request, timing


def test_ac_time_replaces_late_cheap_funding_with_timely_costlier_funding():
    request, timing = timed_book()
    result = decision_request(envelope(request, timing=timing))
    assert result["base"]["result"]["totals"]["funding_cost_annual"] == pytest.approx(.09)
    assert result["timed"]["result"]["totals"]["funding_cost_annual"] == pytest.approx(.9)
    assert result["timed"]["result"]["flows"][0]["source_id"] == "EARLY"
    assert result["timed"]["excluded_lanes"] == [dict(source_id="CHEAP", use_id="U1", reason="ARRIVES_AFTER_DEADLINE")]
    assert result["base"]["request"]["configuration_hash"] != result["timed"]["request"]["configuration_hash"]


def test_ac_time_exact_deadline_and_no_timely_source():
    request, timing = timed_book()
    timing["sources"][0]["available_at"] = "2026-11-27T12:00:00Z"
    result = decision_request(envelope(request, timing=timing))
    assert result["timed"]["result"]["totals"]["funding_cost_annual"] == pytest.approx(.09)
    timing["sources"][0]["calendar"] = "CLOSED"
    timing["sources"][1]["cutoff_at"] = "2026-11-27T08:00:00Z"
    result = decision_request(envelope(request, timing=timing))
    assert result["timed"]["result"]["status"] == "infeasible"
    assert result["timed"]["result"]["flows"] == []
    assert result["timed"]["entities"]["rows"][0]["coverage"] is None


@pytest.mark.parametrize("change", ["expired", "future", "contradiction", "duplicate", "missing", "mismatch"])
def test_ac_time_evidence_and_reference_rejections(change):
    request, timing = timed_book()
    if change == "expired": timing["sources"][0]["evidence"]["expires_at"] = AS_OF
    if change == "future": timing["uses"][0]["evidence"]["captured_at"] = "2026-11-27T10:00:00Z"
    if change == "contradiction": timing["sources"][0]["time_to_cash_minutes"] = 500
    if change == "duplicate": timing["sources"][0]["source_id"] = "EARLY"
    if change == "missing": timing["uses"][0]["evidence"]["origin"] = None
    if change == "mismatch": timing["as_of"] = "2026-11-27T10:00:00Z"
    with pytest.raises(ValueError): decision_request(envelope(request, timing=timing))


def test_ac_entity_denied_lanes_strand_cash_and_explicit_permission_has_separate_identity():
    sources = [source("A_CASH", amount=120, legal_entity="A"), source("B_CASH", amount=30, legal_entity="B")]
    uses = [use("A_PAY", amount=40, legal_entity="A"), use("B_PAY", amount=70, legal_entity="B", policy="soft")]
    rules = [dict(source_id=s["id"], use_id=u["id"], status="allowed" if s["legal_entity"] == u["legal_entity"] else "denied", note="Fictional", provenance="sim") for s in sources for u in uses]
    request = make_request(sources, uses, rules)
    change = dict(source_id="A_CASH", use_id="B_PAY", status="allowed", policy_ref="fictional-policy", effective_at=AS_OF, expires_at="2026-11-28T00:00:00Z")
    result = decision_request(envelope(request, permission_changes=[change]))
    a, b = result["base"]["entities"]["rows"]
    assert a["idle_nominal"] == pytest.approx(80)
    assert b["shortfall"] == pytest.approx(40)
    assert a["denied_cross_entity_lanes"][0]["reason"] == "EXPLICIT_DENY"
    assert result["permission"]["result"]["totals"]["shortfall"] == pytest.approx(0)
    assert result["permission"]["entities"]["rows"][1]["inbound_coverage"] == pytest.approx(40)
    assert result["permission"]["permission_authenticated"] is False
    assert result["permission"]["request"]["configuration_hash"] != request.configuration_hash
    with pytest.raises(ValueError): envelope(request, permission_changes=[change, change])
    change["expires_at"] = AS_OF
    with pytest.raises(ValueError): envelope(request, permission_changes=[change])


def frontier_request(scale=1, hard=False):
    request = make_request([source("CHEAP", amount=100*scale, cost_bps=10), source("BACKUP", amount=100*scale, cost_bps=100)], [use(amount=100*scale, policy="hard" if hard else "soft")])
    frontier = dict(schema_version="sxu-reserve-frontier/1", targets_pct=[0, 50, 100], reservation_cost_bps={"CHEAP":10, "BACKUP":100}, scenarios=[dict(id="base", retained={"CHEAP":1, "BACKUP":1}), dict(id="loss", retained={"CHEAP":0, "BACKUP":1})])
    return envelope(request, frontier=frontier)


@pytest.mark.parametrize("scale", [1e-3, 1, 1e6])
def test_ac_frontier_shared_reservations_match_independent_cost_oracle(scale):
    request = frontier_request(scale)
    report = decision_request(request)
    for point, expected in zip(report["frontier"]["points"], [.2, .7, 1.2], strict=True):
        assert point["verified"] and all(point["verification"].values())
        assert point["total_cost_annual"] == pytest.approx(expected*scale)
        assert verify_reservation_point(request.solve_request, request.frontier, report["base"]["result"], point)
    changed = copy.deepcopy(report["frontier"]["points"][1])
    changed["reservations"][0]["nominal"] = 0
    assert not verify_reservation_point(request.solve_request, request.frontier, report["base"]["result"], changed)


def test_ac_frontier_hard_use_does_not_relax_at_low_target_and_infeasible_has_no_plan():
    request = frontier_request(hard=True)
    report = decision_request(request)
    assert all(p["total_cost_annual"] == pytest.approx(1.2) for p in report["frontier"]["points"])
    request.frontier.scenarios[1].retained["BACKUP"] = 0
    report = decision_request(request)
    for p in report["frontier"]["points"]:
        assert p["status"] == "infeasible" and not p["verified"]
        assert p["reservations"] == [] and p["total_cost_annual"] is None


def test_ac_api_bounds_and_versions():
    request = frontier_request().model_dump(mode="json")
    assert canonical_hash(request) == decision_request(DecisionRequest.model_validate(request))["request_hash"]
    for change in [dict(schema_version="sxu-decision-lab/99"), dict(extra="unknown")]:
        with pytest.raises(ValueError): DecisionRequest.model_validate({**request, **change})
    request["frontier"]["targets_pct"] = [50, 0]
    with pytest.raises(ValueError): DecisionRequest.model_validate(request)


def test_ac_api_real_worker_auth_contract_and_published_vectors(monkeypatch):
    import json
    from pathlib import Path
    from fastapi.testclient import TestClient
    from sources_uses_api.app import app
    monkeypatch.setenv("SOURCES_USES_API_TOKEN", "test-token")
    monkeypatch.setenv("SXU_MODEL_BINDING", "local-sxu-lp-v1")
    monkeypatch.setenv("SXU_ENV", "local")
    vectors = json.loads((Path(__file__).resolve().parents[3] / "contracts/decision_lab/vectors.json").read_text())
    client = TestClient(app)
    assert client.post("/v1/decision", json=vectors[0]["request"]).status_code == 401
    headers = {"authorization": "Bearer test-token"}
    for vector in vectors:
        response = client.post("/v1/decision", json=vector["request"], headers=headers)
        assert response.status_code == 200, response.text
        result = response.json()
        assert result["request_hash"] == vector["result"]["request_hash"]
        assert result["base"]["result"]["status"] == vector["result"]["base"]["result"]["status"]
        if result["frontier"]:
            for a, b in zip(result["frontier"]["points"], vector["result"]["frontier"]["points"], strict=True):
                assert a["verified"] == b["verified"]
                assert a["total_cost_annual"] == pytest.approx(b["total_cost_annual"])
        if result["timed"]:
            assert result["timed"]["result"]["status"] == vector["result"]["timed"]["result"]["status"]
            assert result["timed"]["excluded_lanes"] == vector["result"]["timed"]["excluded_lanes"]
    assert client.post("/v1/decision", content='{"schema_version":1,"schema_version":2}', headers=headers).status_code == 422


def test_ac_frontier_rejects_sub_resolution_loss_fractions():
    raw = frontier_request().model_dump(mode="json")
    raw["frontier"]["scenarios"][1]["retained"]["CHEAP"] = 1e-12
    with pytest.raises(ValueError, match="range"):
        DecisionRequest.model_validate(raw)


def test_ac_frontier_printable_identifiers_cannot_collide_in_sparse_names():
    request = make_request([source("c"), source("b:c")], [use("u", policy="soft")])
    f = dict(schema_version="sxu-reserve-frontier/1", targets_pct=[100], reservation_cost_bps={"c":10, "b:c":10}, scenarios=[dict(id="a:b", retained={"c":1, "b:c":1}), dict(id="a", retained={"c":.5, "b:c":1})])
    result = decision_request(envelope(request, frontier=f))
    assert result["frontier"]["points"][0]["verified"]


def test_ac_api_new_model_requires_separate_production_opt_in(monkeypatch):
    from fastapi.testclient import TestClient
    from sources_uses_api.app import app
    monkeypatch.setenv("SOURCES_USES_API_TOKEN", "test-token")
    monkeypatch.setenv("SXU_MODEL_BINDING", "local-sxu-lp-v1")
    monkeypatch.setenv("SXU_ENV", "production")
    monkeypatch.setenv("SXU_PRODUCTION_ENABLED", "true")
    monkeypatch.delenv("SXU_DECISION_ENABLED", raising=False)
    response = TestClient(app).post("/v1/decision", json=frontier_request().model_dump(mode="json"), headers={"authorization":"Bearer test-token"})
    assert response.status_code == 503
