"""Run fictional SXU cases in one isolated source tree; emit JSON to stdout."""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch


def main() -> None:
    vectors = json.load(sys.stdin)
    os.environ.update(
        SOURCES_USES_API_TOKEN="parity-local-token",
        SXU_MODEL_BINDING="local-sxu-lp-v1",
        SXU_ENV="local",
    )

    import optimization_core
    import sources_uses_api
    from fastapi.testclient import TestClient

    from sources_uses_api.app import app
    from sources_uses_api.contracts import SolveRequest
    from sources_uses_api.optimizer import solve_request

    service_path = Path(sources_uses_api.__file__).resolve()
    core_path = Path(optimization_core.__file__).resolve()
    expected_service = Path(os.environ["SXU_PARITY_SERVICE_ROOT"]).resolve()
    expected_core = Path(os.environ["SXU_PARITY_CORE_ROOT"]).resolve()
    if not service_path.is_relative_to(expected_service):
        raise RuntimeError(f"Loaded service from {service_path}, expected {expected_service}")
    if not core_path.is_relative_to(expected_core):
        raise RuntimeError(f"Loaded optimization core from {core_path}, expected {expected_core}")

    reports = []
    headers = {"Authorization": "Bearer parity-local-token"}
    with TestClient(app) as client:
        for vector in vectors:
            response = client.post("/v1/solve", json=vector["request"], headers=headers)
            reports.append({
                "name": vector["name"],
                "status_code": response.status_code,
                "body": response.json(),
            })

        invalid = json.loads(json.dumps(vectors[0]["request"]))
        invalid["configuration_hash"] = "0" * 64
        response = client.post("/v1/solve", json=invalid, headers=headers)
        invalid_report = {"status_code": response.status_code, "body": response.json()}

    request = SolveRequest.model_validate(vectors[0]["request"])
    with patch(
        "sources_uses_api.optimizer.verify_solution",
        return_value=SimpleNamespace(passed=False),
    ):
        unverified = solve_request(request)

    json.dump(
        {
            "source_paths": {
                "service": str(service_path),
                "optimization_core": str(core_path),
            },
            "cases": reports,
            "invalid": invalid_report,
            "unverified": unverified,
        },
        sys.stdout,
        separators=(",", ":"),
        allow_nan=False,
    )


if __name__ == "__main__":
    main()
