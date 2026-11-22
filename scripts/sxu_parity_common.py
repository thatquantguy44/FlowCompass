"""Shared pinned SXU fixture identity and stable result comparison."""

from __future__ import annotations

import hashlib
import json
import math

BASELINE_COMMIT = "1c3edab6ffb16d476b7e3d5945aa9d20ec30b145"
BASELINE_BLOB = "3a00f663821f3373c307eee0f23c02c4ea76eb13"
ABS_TOL = 1e-7
REL_TOL = 1e-9


def blob_sha(data: bytes) -> str:
    return hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()


def comparable(value: dict) -> dict:
    result = json.loads(json.dumps(value))
    # Execution timing and the installed SciPy version are environmental facts.
    if isinstance(result.get("solver"), dict):
        result["solver"].pop("runtime_seconds", None)
        result["solver"].pop("version", None)
    return result


def equal_with_tolerance(expected, actual, location: str = "result") -> None:
    if isinstance(expected, dict):
        if not isinstance(actual, dict):
            raise AssertionError(f"{location}: expected object, got {type(actual).__name__}")
        if set(expected) != set(actual):
            raise AssertionError(
                f"{location}: fields differ; missing={sorted(set(expected) - set(actual))}, "
                f"extra={sorted(set(actual) - set(expected))}"
            )
        for key in expected:
            equal_with_tolerance(expected[key], actual[key], f"{location}.{key}")
    elif isinstance(expected, list):
        if not isinstance(actual, list):
            raise AssertionError(f"{location}: expected array")
        if len(expected) != len(actual):
            raise AssertionError(f"{location}: length {len(actual)} != {len(expected)}")
        for index, (left, right) in enumerate(zip(expected, actual, strict=True)):
            equal_with_tolerance(left, right, f"{location}[{index}]")
    elif isinstance(expected, bool) or expected is None or isinstance(expected, str):
        if actual != expected or type(actual) is not type(expected):
            raise AssertionError(f"{location}: {actual!r} != {expected!r}")
    elif isinstance(expected, (int, float)):
        if not isinstance(actual, (int, float)) or isinstance(actual, bool):
            raise AssertionError(f"{location}: expected number")
        if not math.isclose(actual, expected, rel_tol=REL_TOL, abs_tol=ABS_TOL):
            raise AssertionError(
                f"{location}: {actual!r} != {expected!r} "
                f"(relative {REL_TOL}, absolute {ABS_TOL})"
            )
    else:
        raise AssertionError(f"{location}: unsupported baseline type {type(expected).__name__}")
