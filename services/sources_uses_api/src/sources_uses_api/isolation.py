"""One active subprocess; timeout kills and reaps the entire solver process."""

import json
import os
import subprocess
import sys
import threading

ACTIVE = threading.Lock()


class WorkerFailure(Exception):
    def __init__(self, code, status):
        self.code, self.status = code, status


def isolated_operation(action, payload, timeout=20.0):
    if not ACTIVE.acquire(blocking=False):
        raise WorkerFailure("SERVICE_BUSY", 429)
    try:
        env = {
            **os.environ,
            "OPENBLAS_NUM_THREADS": "1",
            "OMP_NUM_THREADS": "1",
            "MKL_NUM_THREADS": "1",
        }
        try:
            run = subprocess.run(
                [sys.executable, "-m", "sources_uses_api.worker"],
                input=json.dumps(
                    {"action": action, "payload": payload},
                    ensure_ascii=False,
                    separators=(",", ":"),
                    allow_nan=False,
                ),
                capture_output=True,
                text=True,
                timeout=timeout,
                check=False,
                env=env,
            )
        except subprocess.TimeoutExpired as exc:
            raise WorkerFailure("SOLVE_TIMEOUT", 504) from exc
        if run.returncode or len(run.stdout) > 4_000_000:
            raise WorkerFailure("INVALID_WORKER_RESPONSE", 502)
        try:
            body = json.loads(run.stdout)
        except (ValueError, TypeError) as exc:
            raise WorkerFailure("INVALID_WORKER_RESPONSE", 502) from exc
        if not body.get("ok"):
            raise WorkerFailure(
                body.get("code", "SOLVE_FAILED"),
                422
                if body.get("code")
                in (
                    "MODEL_INPUT_INVALID",
                    "NUMERICAL_RANGE_UNSUPPORTED",
                    "MIP_REQUIRED",
                    "REQUEST_CONTRACT_INVALID",
                )
                else 502,
            )
        return body["result"]
    finally:
        ACTIVE.release()
