"""Version-isolated HTTP lane-cost solve; no v1 downgrade."""

import pytest
from fastapi.testclient import TestClient
from test_lane_cost_v2 import lane, make_v2

from sources_uses_api.app import app


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("SOURCES_USES_API_TOKEN", "test-token")
    monkeypatch.setenv("SXU_MODEL_BINDING", "local-sxu-lp-v1")
    monkeypatch.setenv("SXU_ENV", "local")
    monkeypatch.setenv("SXU_V2_MODEL_BINDING", "local-sxu-lp-v2")
    return TestClient(app)


def test_v2_real_isolated_worker_and_v1_rejection(client):
    request = make_v2([lane()]).model_dump(mode="json")
    headers = {"Authorization": "Bearer test-token"}
    assert client.post("/v1/solve", json=request, headers=headers).status_code == 422
    response = client.post("/v2/solve", json=request, headers=headers)
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["verified"] and data["api_schema_version"] == "2.0.0"
    assert data["totals"]["lane_cost_annual"] == pytest.approx(0.45)


def test_v2_rejects_mutation_and_unauthorized_access(client):
    request = make_v2([lane()]).model_dump(mode="json")
    assert client.post("/v2/solve", json=request).status_code == 401
    request["lane_costs"][0]["cost_bps"] = 100
    response = client.post(
        "/v2/solve", json=request, headers={"Authorization": "Bearer test-token"}
    )
    assert response.status_code == 422
    assert response.json()["code"] == "REQUEST_CONTRACT_INVALID"


def test_published_v2_schema_matches_service_contract():
    import json
    from pathlib import Path

    from sources_uses_api.contracts import LaneSolveRequest

    path = (
        Path(__file__).resolve().parents[3] / "contracts/sources_uses/solve-request-v2.schema.json"
    )
    assert (
        path.read_text()
        == json.dumps(LaneSolveRequest.model_json_schema(), indent=2, sort_keys=True) + "\n"
    )


def test_v2_binding_is_explicit_and_health_advertises_capability(client, monkeypatch):
    headers = {"Authorization": "Bearer test-token"}
    request = make_v2([lane()]).model_dump(mode="json")
    assert "sxu-continuous-lp/2" in client.get("/health").json()["supported_model_versions"]
    monkeypatch.delenv("SXU_V2_MODEL_BINDING")
    assert client.post("/v2/solve", json=request, headers=headers).status_code == 503
    assert "sxu-continuous-lp/2" not in client.get("/health").json()["supported_model_versions"]


def test_duplicate_json_keys_rejected_at_any_depth(client):
    import json

    payload = make_v2([]).model_dump(mode="json")
    raw = json.dumps(payload)
    duplicate_top = raw[:-1] + ', "lane_costs": []}'
    duplicate_nested = raw.replace(
        '"schema_version": "1.0.0"', '"schema_version": "1.0.0", "schema_version": "1.0.0"'
    )
    assert duplicate_nested != raw
    for body in (duplicate_top, duplicate_nested):
        response = client.post(
            "/v2/solve", content=body, headers={"Authorization": "Bearer test-token"}
        )
        assert response.status_code == 422
        assert response.json()["code"] == "REQUEST_CONTRACT_INVALID"


def test_v2_contract_validation_is_isolated(client, monkeypatch):
    from sources_uses_api import app as service

    seen = []

    def worker(action, payload):
        seen.append(action)
        raise service.WorkerFailure("REQUEST_CONTRACT_INVALID", 422)

    monkeypatch.setattr(service, "isolated_operation", worker)
    response = client.post(
        "/v2/solve", json={"bad": "request"}, headers={"Authorization": "Bearer test-token"}
    )
    assert response.status_code == 422
    assert seen == ["solve_v2"]


def test_v2_busy_does_not_block_health(client):
    from sources_uses_api.isolation import ACTIVE

    assert ACTIVE.acquire(blocking=False)
    try:
        response = client.post(
            "/v2/solve",
            json={"bad": "request"},
            headers={"Authorization": "Bearer test-token"},
        )
        assert response.status_code == 429
        assert response.json()["code"] == "SERVICE_BUSY"
        assert client.get("/health").status_code == 200
    finally:
        ACTIVE.release()


def test_real_v2_analysis_reconciles_lane_aware_baseline(client):
    from test_lane_analysis import lane_example

    response = client.post(
        "/v2/analyze", json=lane_example(), headers={"Authorization": "Bearer test-token"}
    )
    assert response.status_code == 200, response.text
    comparison = response.json()["analysis"]["comparison"]
    assert comparison["baseline_cost_annual"] == pytest.approx(2.7)
    assert comparison["proposed_cost_annual"] == pytest.approx(1.35)
    assert (
        client.post(
            "/v1/analyze", json=lane_example(), headers={"Authorization": "Bearer test-token"}
        ).status_code
        == 422
    )


def test_v2_rollover_uses_isolated_worker_and_explicit_binding(client, monkeypatch):
    from test_lane_resilience import lane_scenario

    payload = lane_scenario()
    headers = {"Authorization": "Bearer test-token"}
    assert client.post("/v1/resilience", json=payload, headers=headers).status_code == 422
    response = client.post("/v2/resilience", json=payload, headers=headers)
    assert response.status_code == 200, response.text
    assert response.json()["resilience"]["scenario"]["lane_cost_change_annual"] == pytest.approx(
        -0.2
    )
    monkeypatch.delenv("SXU_V2_MODEL_BINDING")
    assert client.post("/v2/resilience", json=payload, headers=headers).status_code == 503
