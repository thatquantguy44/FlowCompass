"""Compare the running FlowCompass service with a pinned QuantMeridian fixture.

The fixture is the original solver-vectors.json Git blob at QuantMeridian commit
1c3edab6ffb16d476b7e3d5945aa9d20ec30b145. This command needs no network;
an adjacent QuantMeridian checkout can independently confirm the pinned object.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import subprocess
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from sources_uses_api.app import app
from sources_uses_api.contracts import SolveRequest
from sources_uses_api.optimizer import solve_request


ROOT = Path(__file__).resolve().parent.parent
FIXTURE_PATH = Path("contracts/sources_uses/fixtures/solver-vectors.json")
BASELINE_COMMIT = "1c3edab6ffb16d476b7e3d5945aa9d20ec30b145"
BASELINE_BLOB = "3a00f663821f3373c307eee0f23c02c4ea76eb13"
ABS_TOL = 1e-7
REL_TOL = 1e-9


def blob_sha(data: bytes) -> str:
    return hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()


def check_pinned_baseline(qm_path: Path | None) -> list[dict]:
    local_bytes = (ROOT / FIXTURE_PATH).read_bytes()
    assert blob_sha(local_bytes) == BASELINE_BLOB, (
        f"The local pinned fixture changed. Restore {FIXTURE_PATH} from "
        f"QuantMeridian {BASELINE_COMMIT} and review any new baseline separately."
    )
    if qm_path is not None:
        if not qm_path.is_dir():
            raise AssertionError(f"QuantMeridian checkout does not exist: {qm_path}")
        object_name = f"{BASELINE_COMMIT}:{FIXTURE_PATH.as_posix()}"
        result = subprocess.run(
            ["git", "-C", str(qm_path), "show", object_name],
            capture_output=True,
            check=False,
        )
        if result.returncode != 0:
            raise AssertionError(
                f"Cannot read {object_name} in {qm_path}. Fetch the pinned commit history. "
                f"Git reported: {result.stderr.decode(errors='replace').strip()}"
            )
        assert result.stdout == local_bytes, "Local fixture differs from the pinned Git object."
        print(f"Pinned local QuantMeridian object verified: {BASELINE_COMMIT}")
    else:
        print(f"Pinned QuantMeridian fixture verified by Git blob digest: {BASELINE_BLOB}")
        print("Local QuantMeridian checkout unavailable; dual-checkout verification skipped.")
    return json.loads(local_bytes)


def comparable(value: dict) -> dict:
    result = json.loads(json.dumps(value))
    # Execution timing and the installed HiGHS build are environmental facts.
    result["solver"].pop("runtime_seconds", None)
    result["solver"].pop("version", None)
    return result


def equal_with_tolerance(expected, actual, location: str = "result") -> None:
    if isinstance(expected, dict):
        assert isinstance(actual, dict), f"{location}: expected object, got {type(actual).__name__}"
        assert set(expected) == set(actual), (
            f"{location}: fields differ; missing={sorted(set(expected) - set(actual))}, "
            f"extra={sorted(set(actual) - set(expected))}"
        )
        for key in expected:
            equal_with_tolerance(expected[key], actual[key], f"{location}.{key}")
    elif isinstance(expected, list):
        assert isinstance(actual, list), f"{location}: expected array"
        assert len(expected) == len(actual), f"{location}: length {len(actual)} != {len(expected)}"
        for index, (left, right) in enumerate(zip(expected, actual, strict=True)):
            equal_with_tolerance(left, right, f"{location}[{index}]")
    elif isinstance(expected, bool) or expected is None or isinstance(expected, str):
        assert actual == expected and type(actual) is type(expected), (
            f"{location}: {actual!r} != {expected!r}"
        )
    elif isinstance(expected, (int, float)):
        assert isinstance(actual, (int, float)) and not isinstance(actual, bool), (
            f"{location}: expected number"
        )
        assert math.isclose(actual, expected, rel_tol=REL_TOL, abs_tol=ABS_TOL), (
            f"{location}: {actual!r} != {expected!r} "
            f"(relative {REL_TOL}, absolute {ABS_TOL})"
        )
    else:
        raise AssertionError(f"{location}: unsupported baseline type {type(expected).__name__}")


def compare_real_service(vectors: list[dict]) -> None:
    os.environ.update(
        SOURCES_USES_API_TOKEN="parity-local-token",
        SXU_MODEL_BINDING="local-sxu-lp-v1",
        SXU_ENV="local",
    )
    headers = {"Authorization": "Bearer parity-local-token"}
    with TestClient(app) as client:
        for vector in vectors:
            response = client.post("/v1/solve", json=vector["request"], headers=headers)
            assert response.status_code == 200, (
                f"{vector['name']}: service returned {response.status_code}: {response.text}"
            )
            actual = response.json()
            equal_with_tolerance(comparable(vector["result"]), comparable(actual), vector["name"])
            print(f"PASS pinned service parity: {vector['name']}")

        # The pinned QM service test specifies this sanitized contract failure.
        invalid = json.loads(json.dumps(vectors[0]["request"]))
        invalid["configuration_hash"] = "0" * 64
        response = client.post("/v1/solve", json=invalid, headers=headers)
        assert response.status_code == 422, f"Invalid request: HTTP {response.status_code}"
        assert response.json() == {"code": "REQUEST_CONTRACT_INVALID"}, (
            f"Invalid request leaked extra response fields: {response.text}"
        )
        print("PASS pinned invalid-contract invariant")


def check_unverified_invariant(vector: dict) -> None:
    # A deliberately failed independent verification has no valid allocation.
    request = SolveRequest.model_validate(vector["request"])
    with patch("sources_uses_api.optimizer.verify_solution") as check:
        check.return_value.passed = False
        result = solve_request(request)
    assert result["status"] == "unverified" and result["verified"] is False
    assert result["flows"] == [] and result["totals"] is None
    print("PASS unverified-result no-allocation invariant (fault injection)")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--qm", type=Path,
        help="Local QuantMeridian checkout containing the pinned commit. "
        "Defaults to sibling ../QuantMeridian when it exists.",
    )
    args = parser.parse_args()
    sibling = ROOT.parent / "QuantMeridian"
    qm_path = args.qm.resolve() if args.qm is not None else sibling if sibling.exists() else None
    vectors = check_pinned_baseline(qm_path)
    assert {item["name"] for item in vectors} == {"haircut", "priority", "infeasible"}
    compare_real_service(vectors)
    check_unverified_invariant(vectors[0])
    print(f"Pinned parity passed: QuantMeridian {BASELINE_COMMIT}")


if __name__ == "__main__":
    main()
