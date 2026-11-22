"""Execute FlowCompass and pinned QuantMeridian SXU solvers on the same fictional cases.

An adjacent QuantMeridian Git checkout is the default source. Its working tree is
never used: the two Python packages are extracted from the recorded Git commit.
"""

from __future__ import annotations

import argparse
import io
import json
import os
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

from sxu_parity_common import (
    BASELINE_BLOB, BASELINE_COMMIT, blob_sha, comparable, equal_with_tolerance,
)

ROOT = Path(__file__).resolve().parent.parent
FIXTURE_PATH = Path("contracts/sources_uses/fixtures/solver-vectors.json")
SERVICE_SRC = Path("services/sources_uses_api/src")
CORE_SRC = Path("services/optimization_core/src")
RUNTIME_SCRIPT = ROOT / "scripts/sxu-parity-runtime.py"


class ParityError(RuntimeError):
    """Input, Git object, or isolated runtime failure with recovery guidance."""


def git_object(qm: Path, *args: str) -> bytes:
    run = subprocess.run(
        ["git", "-C", str(qm), *args], capture_output=True, check=False
    )
    if run.returncode:
        detail = run.stderr.decode(errors="replace").strip()
        raise ParityError(
            f"Cannot read QuantMeridian Git object ({' '.join(args)}): {detail}. "
            f"Fetch commit {BASELINE_COMMIT} and its tree/blob objects into {qm}."
        )
    return run.stdout


def pinned_fixture(qm: Path, commit: str, expected_blob: str) -> list[dict]:
    if not qm.is_dir():
        raise ParityError(
            f"QuantMeridian checkout not found at {qm}. Clone it beside FlowCompass "
            "or pass --qm PATH."
        )
    object_type = git_object(qm, "cat-file", "-t", commit).strip()
    if object_type != b"commit":
        raise ParityError(f"{commit} is not a Git commit in {qm}.")
    fixture = (ROOT / FIXTURE_PATH).read_bytes()
    if blob_sha(fixture) != expected_blob:
        raise ParityError(
            f"Local fixture {FIXTURE_PATH} differs from recorded Git blob {expected_blob}."
        )
    original = git_object(qm, "show", f"{commit}:{FIXTURE_PATH.as_posix()}")
    if original != fixture:
        raise ParityError(
            f"Local fixture {FIXTURE_PATH} differs from QuantMeridian commit {commit}."
        )
    vectors = json.loads(fixture)
    if len(vectors) != 3 or {item["name"] for item in vectors} != {
        "haircut", "priority", "infeasible"
    }:
        raise ParityError("Pinned fictional case set has changed unexpectedly.")
    return vectors


def archive_source(qm: Path, commit: str, destination: Path) -> None:
    archive = git_object(
        qm, "archive", "--format=tar", commit, SERVICE_SRC.as_posix(), CORE_SRC.as_posix()
    )
    with tarfile.open(fileobj=io.BytesIO(archive), mode="r:") as tar:
        for member in tar.getmembers():
            target = (destination / member.name).resolve()
            if not target.is_relative_to(destination.resolve()) or not (
                member.isfile() or member.isdir()
            ):
                raise ParityError(f"Unsafe pinned Git archive member: {member.name}")
        tar.extractall(destination, filter="data")
    for required in (
        destination / SERVICE_SRC / "sources_uses_api/app.py",
        destination / SERVICE_SRC / "sources_uses_api/optimizer.py",
        destination / CORE_SRC / "optimization_core/solver.py",
    ):
        if not required.is_file():
            raise ParityError(
                f"Pinned QuantMeridian archive lacks {required.relative_to(destination)}"
            )


def execute_runtime(source_root: Path, vectors: list[dict], label: str) -> dict:
    service = (source_root / SERVICE_SRC).resolve()
    core = (source_root / CORE_SRC).resolve()
    environment = {
        **os.environ,
        "PYTHONPATH": os.pathsep.join((str(service), str(core))),
        "SXU_PARITY_SERVICE_ROOT": str(service),
        "SXU_PARITY_CORE_ROOT": str(core),
        "OPENBLAS_NUM_THREADS": "1",
        "OMP_NUM_THREADS": "1",
        "MKL_NUM_THREADS": "1",
    }
    try:
        run = subprocess.run(
            [sys.executable, str(RUNTIME_SCRIPT)],
            input=json.dumps(vectors),
            capture_output=True,
            text=True,
            cwd=source_root,
            env=environment,
            timeout=90,
            check=False,
        )
    except subprocess.TimeoutExpired as exc:
        raise ParityError(f"{label} solver runtime exceeded 90 seconds.") from exc
    if run.returncode:
        raise ParityError(
            f"{label} solver runtime failed ({run.returncode}): "
            f"{run.stderr.strip() or run.stdout.strip()}"
        )
    try:
        report = json.loads(run.stdout)
    except json.JSONDecodeError as exc:
        raise ParityError(
            f"{label} solver runtime produced invalid JSON: {run.stdout[:500]}"
        ) from exc
    for package, expected in (
        ("service", service),
        ("optimization_core", core),
    ):
        path = Path(report["source_paths"][package]).resolve()
        if not path.is_relative_to(expected):
            raise ParityError(f"{label} loaded {package} from {path}; expected {expected}")
    return report


def compare_reports(vectors: list[dict], qm_report: dict, fc_report: dict) -> None:
    for label, report in (("QuantMeridian", qm_report), ("FlowCompass", fc_report)):
        cases = report["cases"]
        if [case["name"] for case in cases] != [vector["name"] for vector in vectors]:
            raise AssertionError(f"{label}: fictional cases returned out of order or missing")
        for vector, case in zip(vectors, cases, strict=True):
            if case["status_code"] != 200:
                raise AssertionError(
                    f"{label} {vector['name']}: HTTP {case['status_code']}: {case['body']}"
                )
            equal_with_tolerance(
                comparable(vector["result"]), comparable(case["body"]),
                f"{label}.{vector['name']}",
            )
        if report["invalid"] != {
            "status_code": 422,
            "body": {"code": "REQUEST_CONTRACT_INVALID"},
        }:
            raise AssertionError(
                f"{label}: invalid contract was not sanitized: {report['invalid']}"
            )
        unverified = report["unverified"]
        if unverified["status"] != "unverified" or unverified["verified"] is not False:
            raise AssertionError(f"{label}: failed verification did not produce unverified status")
        if not (
            unverified["flows"] == []
            and unverified["sources"] == []
            and unverified["uses"] == []
            and unverified["totals"] is None
        ):
            raise AssertionError(f"{label}: failed verification exposed an allocation")

    for qm_case, fc_case in zip(qm_report["cases"], fc_report["cases"], strict=True):
        equal_with_tolerance(
            comparable(qm_case["body"]), comparable(fc_case["body"]),
            f"dual.{qm_case['name']}",
        )
    equal_with_tolerance(
        comparable(qm_report["unverified"]), comparable(fc_report["unverified"]),
        "dual.unverified",
    )


def run_dual_parity(
    qm: Path, commit: str = BASELINE_COMMIT, expected_blob: str = BASELINE_BLOB
) -> dict:
    qm = qm.resolve()
    vectors = pinned_fixture(qm, commit, expected_blob)
    with tempfile.TemporaryDirectory(prefix="sxu-qm-pinned-") as temporary:
        archived = Path(temporary)
        archive_source(qm, commit, archived)
        qm_report = execute_runtime(archived, vectors, "QuantMeridian")
        fc_report = execute_runtime(ROOT, vectors, "FlowCompass")
        compare_reports(vectors, qm_report, fc_report)
    return {
        "commit": commit,
        "fixture_blob": expected_blob,
        "quantmeridian": qm_report,
        "flowcompass": fc_report,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--qm", type=Path, default=ROOT.parent / "QuantMeridian",
        help="QuantMeridian Git checkout containing the pinned commit (default: ../QuantMeridian).",
    )
    args = parser.parse_args()
    try:
        evidence = run_dual_parity(args.qm)
    except (AssertionError, OSError, ValueError, ParityError, tarfile.TarError) as exc:
        print(f"Dual-runtime parity failed: {exc}", file=sys.stderr)
        return 1
    print(f"Pinned QuantMeridian commit: {evidence['commit']}")
    print(f"Pinned fictional fixture blob: {evidence['fixture_blob']}")
    for label, key in (("QuantMeridian", "quantmeridian"), ("FlowCompass", "flowcompass")):
        paths = evidence[key]["source_paths"]
        print(f"{label} service source: {paths['service']}")
        print(f"{label} optimization core: {paths['optimization_core']}")
    for name in ("haircut", "priority", "infeasible"):
        print(f"PASS dual-runtime solve: {name}")
    print("PASS dual-runtime invalid contract and unverified no-allocation invariants")
    print("Dual-runtime SXU parity passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
