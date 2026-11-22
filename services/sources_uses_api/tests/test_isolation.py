import os
import subprocess
import sys

import pytest

from sources_uses_api.isolation import ACTIVE, WorkerFailure, isolated_operation


def test_busy_service_does_not_queue_another_solve():
    ACTIVE.acquire()
    try:
        with pytest.raises(WorkerFailure) as error:
            isolated_operation("solve", {})
        assert error.value.code == "SERVICE_BUSY"
    finally:
        ACTIVE.release()


def test_real_timeout_kills_worker_and_releases_slot(monkeypatch, tmp_path):
    real_run = subprocess.run
    pidfile = tmp_path / "pid"
    script = f'import os,time;open({str(pidfile)!r},"w").write(str(os.getpid()));time.sleep(10)'

    def slow_worker(*args, **kwargs):
        return real_run(
            [sys.executable, "-c", script], capture_output=True, text=True, timeout=0.3, check=False
        )

    monkeypatch.setattr("sources_uses_api.isolation.subprocess.run", slow_worker)
    with pytest.raises(WorkerFailure) as error:
        isolated_operation("solve", {}, timeout=0.3)
    assert error.value.code == "SOLVE_TIMEOUT" and not ACTIVE.locked()
    pid = int(pidfile.read_text())
    with pytest.raises(ProcessLookupError):
        os.kill(pid, 0)
