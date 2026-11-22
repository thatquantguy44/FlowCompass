import json

import pytest
from books import make_request
from fastapi.testclient import TestClient

from sources_uses_api.app import app


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("SOURCES_USES_API_TOKEN", "test-token")
    monkeypatch.setenv("SXU_MODEL_BINDING", "local-sxu-lp-v1")
    monkeypatch.setenv("SXU_ENV", "local")
    return TestClient(app)


def test_service_auth_binding_and_production_guards(client, monkeypatch):
    payload = make_request().model_dump(mode="json")
    assert client.post("/v1/solve", json=payload).status_code == 401
    monkeypatch.delenv("SXU_MODEL_BINDING")
    assert (
        client.post(
            "/v1/solve", json=payload, headers={"Authorization": "Bearer test-token"}
        ).status_code
        == 503
    )
    monkeypatch.setenv("SXU_MODEL_BINDING", "local-sxu-lp-v1")
    monkeypatch.setenv("SXU_ENV", "production")
    assert (
        client.post(
            "/v1/solve", json=payload, headers={"Authorization": "Bearer test-token"}
        ).status_code
        == 503
    )


def test_real_isolated_http_solve_matches_direct_result(client):
    from sources_uses_api.optimizer import solve_request

    req = make_request()
    expected = solve_request(req)
    response = client.post(
        "/v1/solve",
        json=req.model_dump(mode="json"),
        headers={"Authorization": "Bearer test-token"},
    )
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["verified"]
    assert result["flows"] == expected["flows"]
    assert result["totals"] == expected["totals"]
    assert result["request_hash"] == expected["request_hash"]


def test_invalid_contract_is_sanitized(client):
    payload = make_request().model_dump(mode="json")
    payload["configuration_hash"] = "0" * 64
    r = client.post("/v1/solve", json=payload, headers={"Authorization": "Bearer test-token"})
    assert r.status_code == 422
    assert r.json()["code"] == "REQUEST_CONTRACT_INVALID"
    assert "configuration" not in r.text


def test_oversized_body_rejected(client):
    r = client.post(
        "/v1/solve", content="x" * 600000, headers={"Authorization": "Bearer test-token"}
    )
    assert r.status_code == 413


def test_utf8_payload_is_not_truncated_by_the_worker_envelope(client):
    req = make_request().model_dump(mode="json")
    req["configuration"]["sources"][0]["tags"] = ["é" * 90] * 1000
    from sources_uses_api.contracts import ConfigurationContent, configuration_hash

    req["configuration_hash"] = configuration_hash(
        ConfigurationContent.model_validate(req["configuration"])
    )
    response = client.post(
        "/v1/solve",
        content=json.dumps(req, ensure_ascii=False).encode(),
        headers={"Authorization": "Bearer test-token", "Content-Type": "application/json"},
    )
    assert response.status_code == 200, response.text
    assert response.json()["verified"]


def test_real_analysis_http_matches_direct_comparison(client):
    from test_analysis import example

    from sources_uses_api.analysis import AnalysisRequest, analyze_request

    payload = example()
    expected = analyze_request(AnalysisRequest.model_validate(payload))
    response = client.post(
        "/v1/analyze", json=payload, headers={"Authorization": "Bearer test-token"}
    )
    assert response.status_code == 200, response.text
    assert response.json()["analysis"] == expected["analysis"]


def test_real_resilience_matches_direct_and_reports_numerical_rejection(client):
    from test_resilience import scenario

    from sources_uses_api.resilience import ResilienceRequest, resilience_request

    payload = scenario()
    expected = resilience_request(ResilienceRequest.model_validate(payload))
    response = client.post(
        "/v1/resilience", json=payload, headers={"Authorization": "Bearer test-token"}
    )
    assert response.status_code == 200, response.text
    actual = response.json()
    actual["resilience"]["scenario"]["result"]["solver"]["runtime_seconds"] = expected[
        "resilience"
    ]["scenario"]["result"]["solver"]["runtime_seconds"]
    assert actual["resilience"] == expected["resilience"]
    payload["retained_fraction"] = 1e-12
    failed = client.post(
        "/v1/resilience", json=payload, headers={"Authorization": "Bearer test-token"}
    )
    assert failed.status_code == 422 and failed.json()["code"] == "NUMERICAL_RANGE_UNSUPPORTED"
    assert "base" not in failed.json()
