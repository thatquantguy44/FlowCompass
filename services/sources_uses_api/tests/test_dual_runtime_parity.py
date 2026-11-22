"""Integration checks for pinned, isolated SXU source comparison."""

import importlib.util
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest


ROOT = Path(__file__).resolve().parents[3]
FIXTURE = ROOT / "contracts/sources_uses/fixtures/solver-vectors.json"


@pytest.fixture(scope="module")
def parity_module():
    scripts = ROOT / "scripts"
    sys.path.insert(0, str(scripts))
    try:
        spec = importlib.util.spec_from_file_location(
            "sxu_dual_runtime_parity", scripts / "verify-sxu-dual-runtime.py"
        )
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        yield module
    finally:
        sys.path.remove(str(scripts))


def git(repo: Path, *args: str) -> str:
    return subprocess.run(
        ["git", "-C", str(repo), *args],
        check=True, capture_output=True, text=True,
    ).stdout.strip()


def commit(repo: Path) -> str:
    git(repo, "add", ".")
    git(repo, "-c", "core.hooksPath=/dev/null", "commit", "-qm", "fictional parity source")
    return git(repo, "rev-parse", "HEAD")


def make_local_qm(repo: Path) -> str:
    repo.mkdir()
    git(repo, "init", "-q")
    git(repo, "config", "user.name", "Parity Test")
    git(repo, "config", "user.email", "parity@example.invalid")
    for package in ("sources_uses_api", "optimization_core"):
        source = ROOT / "services" / package / "src"
        destination = repo / "services" / package / "src"
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(source, destination, ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
    fixture_destination = repo / "contracts/sources_uses/fixtures/solver-vectors.json"
    fixture_destination.parent.mkdir(parents=True)
    shutil.copy2(FIXTURE, fixture_destination)
    return commit(repo)


def test_dual_runtime_uses_archived_source_and_reports_field_mismatch(
    parity_module, tmp_path
):
    repo = tmp_path / "QuantMeridian"
    first_commit = make_local_qm(repo)
    evidence = parity_module.run_dual_parity(repo, commit=first_commit)
    assert evidence["commit"] == first_commit
    for package in ("service", "optimization_core"):
        qm_path = evidence["quantmeridian"]["source_paths"][package]
        fc_path = evidence["flowcompass"]["source_paths"][package]
        assert "sxu-qm-pinned-" in qm_path
        assert str(repo) not in qm_path  # Git archive, not its mutable working tree.
        assert qm_path != fc_path

    version_file = repo / "services/sources_uses_api/src/sources_uses_api/verification.py"
    original = version_file.read_text()
    changed = original.replace(
        'MODEL_VERSION = "sxu-continuous-lp/1"',
        'MODEL_VERSION = "sxu-continuous-lp/test"',
        1,
    )
    assert changed != original
    version_file.write_text(changed)
    # The current checkout can diverge without changing the pinned Git object.
    still_pinned = parity_module.run_dual_parity(repo, commit=first_commit)
    assert still_pinned["commit"] == first_commit
    changed_commit = commit(repo)
    scripts = ROOT / "scripts"
    check = (
        "import runpy,sys; from pathlib import Path; "
        "sys.path.insert(0,sys.argv[1]); "
        "runpy.run_path(sys.argv[2])['run_dual_parity'](Path(sys.argv[3]),commit=sys.argv[4])"
    )
    optimized = subprocess.run(
        [sys.executable, "-O", "-c", check, str(scripts),
         str(scripts / "verify-sxu-dual-runtime.py"), str(repo), changed_commit],
        capture_output=True, text=True,
        env={**os.environ, "PYTHONOPTIMIZE": "1"},
        check=False,
        timeout=120,
    )
    assert optimized.returncode != 0
    assert "QuantMeridian.haircut.model_version" in optimized.stderr


def test_dual_runtime_requires_checkout_and_commit(parity_module, tmp_path):
    with pytest.raises(parity_module.ParityError, match="checkout not found"):
        parity_module.run_dual_parity(tmp_path / "missing")
    repo = tmp_path / "QuantMeridian"
    make_local_qm(repo)
    with pytest.raises(parity_module.ParityError, match="Fetch commit"):
        parity_module.run_dual_parity(repo, commit="0" * 40)


def test_runtime_rejects_editable_install_fallback(parity_module, tmp_path):
    vectors = json.loads(FIXTURE.read_text())
    with pytest.raises(parity_module.ParityError, match="Loaded service from"):
        parity_module.execute_runtime(tmp_path, vectors, "misconfigured")


def test_fixture_only_parity_rejects_changed_blob_under_optimized_python(tmp_path):
    fake_root = tmp_path / "project"
    fake_fixture = fake_root / "contracts/sources_uses/fixtures/solver-vectors.json"
    fake_fixture.parent.mkdir(parents=True)
    fake_fixture.write_text("[]")
    scripts = ROOT / "scripts"
    check = (
        "import runpy,sys; from pathlib import Path; "
        "sys.path.insert(0,sys.argv[1]); module=runpy.run_path(sys.argv[2]); "
        "fn=module['check_pinned_baseline']; fn.__globals__['ROOT']=Path(sys.argv[3]); fn(None)"
    )
    optimized = subprocess.run(
        [sys.executable, "-O", "-c", check, str(scripts),
         str(scripts / "verify-sxu-parity.py"), str(fake_root)],
        capture_output=True, text=True,
        env={**os.environ, "PYTHONOPTIMIZE": "1"},
        check=False,
        timeout=15,
    )
    assert optimized.returncode != 0
    assert "The local pinned fixture changed" in optimized.stderr
