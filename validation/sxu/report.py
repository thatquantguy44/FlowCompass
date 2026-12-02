"""Reproducible evidence receipts; no benchmark or production approval claim."""

from datetime import datetime, timezone
import hashlib
from importlib.metadata import version
import json
import math
from pathlib import Path
import platform
import subprocess

import numpy
import scipy

from validation.sxu import VERSION
from validation.sxu.harness import evaluate_case, load_cases
from validation.sxu.independence import check_boundary

ROOT = Path(__file__).resolve().parents[2]
BASELINE = "1ffa69d6c45b5524afe63336b35b96d7762a1219"
PRODUCTION = (
    "services/optimization_core/src",
    "services/sources_uses_api/src",
    "services/optimization_core/pyproject.toml",
    "services/sources_uses_api/pyproject.toml",
)


def git(*args):
    result = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=False)
    return result.stdout.strip() if result.returncode == 0 else None


def fingerprints(paths):
    files = sorted(
        {
            p
            for path in paths
            for p in ([path] if path.is_file() else path.rglob("*"))
            if p.is_file()
            and "__pycache__" not in p.parts
            and p.suffix in (".py", ".json", ".mjs", ".md", ".toml")
        }
    )
    values = {
        p.relative_to(ROOT).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in files
    }
    digest = hashlib.sha256(
        json.dumps(values, sort_keys=True, separators=(",", ":")).encode()
    ).hexdigest()
    return dict(sha256=digest, files=values)


def build_report(case_ids=None, runner=None):
    cases = load_cases()
    if case_ids:
        unknown = set(case_ids) - {c["id"] for c in cases}
        if unknown:
            raise ValueError(f"Unknown case IDs: {', '.join(sorted(unknown))}")
        cases = [c for c in cases if c["id"] in case_ids]
    boundary = check_boundary()
    results = (
        [evaluate_case(c, **({"runner": runner} if runner else {})) for c in cases]
        if boundary["passed"]
        else []
    )
    unchanged = (
        subprocess.run(
            ["git", "diff", "--quiet", BASELINE, "--", *PRODUCTION], cwd=ROOT, check=False
        ).returncode
        == 0
    )
    failures = sum(r["status"] != "PASS" for r in results)
    findings = [*boundary["findings"]]
    if not unchanged:
        findings.append(
            dict(
                path="baseline",
                classification="unresolved_disagreement",
                message="Production source differs from frozen baseline or baseline is unavailable; explicitly review a new baseline.",
            )
        )
    return dict(
        schema_version=VERSION,
        generated_at=datetime.now(timezone.utc).isoformat(),
        status="PASS" if not failures and not findings and results else "FAIL",
        identity=dict(
            revision=git("rev-parse", "HEAD"),
            branch=git("branch", "--show-current"),
            working_tree_dirty=git("status", "--porcelain") != "",
            frozen_baseline=BASELINE,
            frozen_production_unchanged=unchanged,
            validation=fingerprints(
                [
                    ROOT / "validation",
                    ROOT / "scripts/validate-sxu.py",
                    ROOT / "scripts/validate-sxu.mjs",
                    ROOT / "docs/model-validation/PROOFS.md",
                ]
            ),
            production=fingerprints([ROOT / p for p in PRODUCTION]),
        ),
        runtime=dict(
            python=platform.python_version(),
            scipy=scipy.__version__,
            numpy=numpy.__version__,
            platform=platform.platform(),
            dependencies={
                name: version(name)
                for name in (
                    "numpy",
                    "scipy",
                    "pydantic",
                    "fastapi",
                    "pytest",
                    "sources-uses-api",
                    "quantmeridian-optimization-core",
                )
            },
            solver="scipy.optimize.linprog(method=highs); same engine as production",
        ),
        independence=boundary,
        summary=dict(
            cases=len(results),
            passed=len(results) - failures,
            failed=failures,
            findings=len(findings) + sum(len(r["findings"]) for r in results),
        ),
        comparison_policy=dict(
            status="Provisional frozen thresholds; no new numerical policy approved",
            legacy_equality="max(1e-8, 1e-9 * max(abs(actual), abs(expected)))",
            legacy_bound="1e-9 * max(abs(limit), 1e-9)",
            frontier_equality="max(1e-9, 1e-9 * max(abs(actual), abs(expected)))",
            frontier_bound="1e-9 * max(1, abs(limit))",
            nonnegative="strict for flow/reservation recommendations",
            residuals="original native amounts, weighted amount-bps, annual cost or dimensionless; no monetary scaling",
        ),
        coverage_gaps=[
            "Formulation independence only; SciPy/HiGHS remains shared.",
            "Eight tiny synthetic cases are not a scale qualification or a supported operating envelope.",
            "Full invalid-input, authentication, marginal/dual-certificate and numerical-boundary validation is outside this comparison suite.",
            "Economic-policy concerns MV-POL-001..004, workload/latency gates and detailed numerical-policy decisions remain open.",
        ],
        findings=findings,
        cases=results,
    )


def markdown(report):
    identity, runtime = report["identity"], report["runtime"]
    lines = [
        "# Independent SXU validation receipt",
        "",
        f"Result: **{report['status']}**. {report['summary']['passed']}/{report['summary']['cases']} cases passed; {report['summary']['findings']} findings.",
        "",
        f"Generated: {report['generated_at']}",
        f"Revision: `{identity['revision']}`; branch `{identity['branch']}`; working tree dirty: `{identity['working_tree_dirty']}`.",
        f"Frozen production baseline: `{identity['frozen_baseline']}`; unchanged: `{identity['frozen_production_unchanged']}`.",
        f"Validation fingerprint: `{identity['validation']['sha256']}`.",
        f"Production fingerprint: `{identity['production']['sha256']}`.",
        f"Python {runtime['python']}; SciPy {runtime['scipy']}; NumPy {runtime['numpy']}.",
        "",
        "| Case | Result | Findings | Largest absolute residual by unit |",
        "| --- | --- | --- | --- |",
    ]
    for case in report["cases"]:
        residuals = {}
        for r in case["residuals"]:
            if r["absolute_error"] is not None:
                residuals[r["unit"]] = max(residuals.get(r["unit"], 0), r["absolute_error"])
        lines.append(
            f"| {case['case_id']} — {case['title']} | {case['status']} | {len(case['findings'])} | "
            + "; ".join(f"{unit}: {value:.6g}" for unit, value in sorted(residuals.items()))
            + " |"
        )
    lines += ["", "## Findings", ""]
    findings = report["findings"] + [
        dict(f, case=case["case_id"]) for case in report["cases"] for f in case["findings"]
    ]
    lines += [
        f"- {f.get('case', 'suite')} / `{f['path']}` / {f['classification']}: {f['message']}"
        for f in findings
    ] or ["None in this run."]
    lines += [
        "",
        "## Coverage gaps",
        "",
        *["- " + gap for gap in report["coverage_gaps"]],
        "",
        "## Validation integrity",
        "",
        "Fixed synthetic clocks and inputs; solver-free Fraction anchors with written optimality arguments. JSON contains exact inputs, both outputs, per-file hashes, dependency versions, per-comparison residuals/tolerances and classifications. Equivalent feasible optimal allocations are accepted. Production model rules and tolerances are unchanged. Inspect the JSON alongside this summary; this receipt grants no production or integration approval.",
        "",
    ]
    return "\n".join(lines)


def json_safe(value):
    """Keep rejected nonfinite numbers visible in a strict JSON failure receipt."""
    if isinstance(value, float) and not math.isfinite(value):
        return {"invalid_numeric": repr(value)}
    if isinstance(value, dict):
        return {key: json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [json_safe(item) for item in value]
    return value


def write_report(report, output_dir):
    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / "report.json").write_text(
        json.dumps(json_safe(report), indent=2, sort_keys=True, allow_nan=False) + "\n"
    )
    (output_dir / "report.md").write_text(markdown(report))
