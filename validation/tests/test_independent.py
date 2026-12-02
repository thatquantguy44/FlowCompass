"""AC-MV acceptance tests and deliberate-fault checks for the validator itself."""

from copy import deepcopy
from fractions import Fraction
import hashlib
import json
from pathlib import Path
import subprocess
import sys

import pytest

from validation.sxu.checks import Checks, flow_metrics
from validation.sxu.exact import anchors
from validation.sxu.harness import evaluate_case, load_cases, production_runner
from validation.sxu.independence import check_boundary, inspect_source
from validation.sxu.reference import solve_decision, timed_book
from validation.sxu.report import ROOT, build_report, write_report

CASES = load_cases()


@pytest.mark.parametrize("case", CASES, ids=lambda c: c["id"])
def test_ac_mv_reference_exact_compare_residuals(case):
    result = evaluate_case(case)
    assert result["status"] == "PASS", result["findings"]
    assert result["exact_anchors"]
    assert result["residuals"]
    assert all(r["passed"] for r in result["residuals"])
    assert (
        result["input_sha256"]
        == hashlib.sha256(
            json.dumps(case["request"], sort_keys=True, separators=(",", ":")).encode()
        ).hexdigest()
    )


def test_ac_mv_exact_rational_costs():
    expected = dict(anchors("MV-CASE-006"))
    assert [expected[f"frontier.{target}.total_cost_annual"] for target in (0, 50, 100)] == [
        Fraction(1, 5),
        Fraction(7, 10),
        Fraction(6, 5),
    ]


def test_ac_mv_compare_equivalent_split_is_accepted():
    def alternative(payload):
        output = production_runner(payload)
        result = output["base"]["result"]
        result["flows"] = [
            dict(source_id=sid, use_id="HARD", nominal=50.0, coverage=50.0) for sid in ("E1", "E2")
        ]
        for source in result["sources"]:
            source.update(used=50.0, idle=50.0)
        return output

    result = evaluate_case(CASES[7], alternative)
    assert result["status"] == "PASS", result["findings"]
    assert any(o["classification"] == "equivalent_optimum" for o in result["observations"])


def set_value(output, path, value):
    for key in path[:-1]:
        output = output[key]
    output[path[-1]] = value


FAULTS = [
    (0, ("base", "result", "totals", "funding_cost_annual"), 123, "totals.funding_cost_annual"),
    (0, ("base", "result", "totals", "objective_annual"), 123, "totals.objective_annual"),
    (0, ("base", "result", "flows", 0, "coverage"), 99, "flow[0].coverage"),
    (0, ("base", "result", "flows", 0, "nominal"), 101, "capacity."),
    (0, ("timed", "result", "flows", 0, "source_id"), "C", "timed.flow[0]"),
    (0, ("base", "result", "verified"), False, "verified"),
    (0, ("base", "result", "verification", "lp_dual_passed"), False, "verification.lp_dual_passed"),
    (0, ("base", "result", "status"), "unverified", "base"),
    (0, ("base", "result", "uses", 0, "shortfall"), 1, "shortfall"),
    (0, ("base", "entities", "rows", 0, "source_draw"), 101, "source_draw"),
    (2, ("base", "result", "diagnostic", "minimum_hard_gap"), 0, "minimum_hard_gap"),
    (2, ("base", "entities", "rows", 0, "nominal_capacity"), 100, "nominal_capacity"),
    (3, ("base", "result", "stages", 0, "weighted_shortfall"), 0, "stages"),
    (4, ("base", "result", "flows", 0, "use_id"), "B_PAY", "base.flow[0]"),
    (5, ("frontier", "points", 1, "reservations", 0, "nominal"), 0, "scenario."),
    (5, ("frontier", "points", 1, "scenarios", 1, "flows"), [], "minimum_coverage."),
    (5, ("frontier", "points", 1, "scenarios", 0, "flows"), [], "base_priority."),
    (5, ("frontier", "points", 1, "total_cost_annual"), 0.2, "total_cost_annual"),
    (5, ("frontier", "points", 1, "verified"), False, "verified"),
    (5, ("frontier", "points", 1, "verification", "business"), False, "verification.business"),
    (6, ("frontier", "points", 1, "status"), "optimal", "comparison"),
]


@pytest.mark.parametrize(
    "index,path,value,finding", FAULTS, ids=["-".join(map(str, f[1])) for f in FAULTS]
)
def test_ac_mv_compare_rejects_deliberate_fault(index, path, value, finding):
    def corrupted(payload):
        output = production_runner(payload)
        set_value(output, path, value)
        return output

    result = evaluate_case(CASES[index], corrupted)
    assert result["status"] == "FAIL"
    assert any(finding in f["path"] for f in result["findings"]), result["findings"]
    assert not any(o["classification"] == "equivalent_optimum" for o in result["observations"])


def test_ac_mv_report_nonoptimal_cannot_be_a_matching_success(monkeypatch, tmp_path):
    # Even matching engine limits are not a mathematical validation pass.
    import validation.sxu.harness as harness

    def limited(_payload):
        return dict(
            base=dict(status="limit", flows=[], stages=[]),
            timed=None,
            permission=None,
            frontier=None,
        )

    monkeypatch.setattr(harness, "solve_decision", limited)

    def product_limit(payload):
        output = production_runner(payload)
        output["base"]["result"].update(status="limit", verified=False, flows=[], totals=None)
        return output

    result = harness.evaluate_case(CASES[7], product_limit)
    assert result["status"] == "FAIL"  # Exact optimal anchor forbids inconclusive agreement.
    assert any(f["classification"] == "numerical_ambiguity" for f in result["findings"])


def test_ac_mv_independence_allowlist():
    assert check_boundary()["passed"]


@pytest.mark.parametrize(
    "source",
    [
        "from sources_uses_api.optimizer import solve_request",
        "import optimization_core.builder",
        "from .harness import production_runner",
        "import importlib",
        "__import__('sources_uses_api')",
        "eval('1')",
        "exec('pass')",
        "getattr(object, 'x')",
        "open('production.py')",
    ],
)
def test_ac_mv_independence_rejects_boundary_regression(source):
    assert inspect_source(source, "candidate.py")["findings"]


def test_ac_mv_independence_reference_runs_with_product_imports_blocked():
    program = """
import importlib.abc, json, sys
class BlockProduction(importlib.abc.MetaPathFinder):
    def find_spec(self, fullname, path=None, target=None):
        if fullname.split('.')[0] in {'sources_uses_api', 'optimization_core'}:
            raise AssertionError('Production import in standalone reference: '+fullname)
sys.meta_path.insert(0, BlockProduction())
from validation.sxu.reference import solve_decision
assert solve_decision(json.load(sys.stdin))['base']['status'] == 'optimal'
"""
    child = subprocess.run(
        [sys.executable, "-c", program],
        input=json.dumps(CASES[5]["request"]),
        text=True,
        cwd=ROOT,
        capture_output=True,
    )
    assert child.returncode == 0, child.stderr


def rehash(payload):
    book = deepcopy(payload["solve_request"]["configuration"])
    for key in ("sources", "uses"):
        book[key].sort(key=lambda r: r["id"])
    book["compatibility"].sort(key=lambda r: (r["source_id"], r["use_id"]))
    payload["solve_request"]["configuration_hash"] = hashlib.sha256(
        json.dumps(book, sort_keys=True, separators=(",", ":")).encode()
    ).hexdigest()


def test_ac_mv_reference_hard_stress_remains_full_at_zero_soft_target():
    payload = deepcopy(CASES[5]["request"])
    payload["solve_request"]["configuration"]["uses"][0]["policy"] = "hard"
    payload["frontier"]["targets_pct"] = [0]
    rehash(payload)
    reference = solve_decision(payload)["frontier"]["points"][0]
    production = production_runner(payload)["frontier"]["points"][0]
    for point in (reference, production):
        loss = point["scenarios"][1]
        assert sum(f["coverage"] for f in loss["flows"]) == 100
        assert next(r["nominal"] for r in point["reservations"] if r["source_id"] == "B") == 100
    assert production["total_cost_annual"] == pytest.approx(1.2)


@pytest.mark.parametrize("change", ["closed", "cutoff"])
def test_ac_mv_reference_timing_blocks_calendar_and_cutoff(change):
    payload = deepcopy(CASES[1]["request"])
    row = payload["timing"]["sources"][0]
    if change == "closed":
        row["calendar"] = "CLOSED"
    else:
        row["cutoff_at"] = "2026-11-27T08:00:00Z"
    book, excluded = timed_book(payload["solve_request"]["configuration"], payload["timing"])
    assert (row["source_id"], "PAY") in excluded
    actual = production_runner(payload)["timed"]
    assert sorted((r["source_id"], r["use_id"]) for r in actual["excluded_lanes"]) == excluded
    assert solve_decision(payload)["timed"]["status"] == actual["result"]["status"] == "optimal"


def test_ac_mv_reference_lane_maximum_and_funding_coverage_factor():
    payload = deepcopy(CASES[0]["request"])
    payload["timing"] = None
    book = payload["solve_request"]["configuration"]
    book["sources"][0].update(haircut_pct=20, maximum=50)
    rehash(payload)
    # Cheap nominal 50 covers 40; backup nominal 60 covers the remaining 60.
    expected_cost = Fraction(50 * 10 + 60 * 100, 10000)
    for result in (solve_decision(payload)["base"], production_runner(payload)["base"]["result"]):
        checks = Checks()
        metrics = flow_metrics(book, result["flows"], checks, "haircut-and-limit")
        assert not checks.findings
        assert metrics["used"] == {"C": 50, "B": 60}
        assert metrics["funding_cost_annual"] == pytest.approx(float(expected_cost))


def test_ac_mv_residuals_enforce_per_use_floor_and_original_units():
    book = deepcopy(CASES[5]["request"]["solve_request"]["configuration"])
    use = deepcopy(book["uses"][0])
    use.update(id="OTHER")
    book["uses"].append(use)
    checks = Checks()
    flow_metrics(
        book,
        [dict(source_id="C", use_id="SOFT", nominal=100, coverage=100)],
        checks,
        "stress",
        floor={"SOFT": 50, "OTHER": 50},
        context="frontier",
    )
    assert any(f["path"] == "stress.minimum_coverage.OTHER" for f in checks.findings)
    residual = next(r for r in checks.residuals if r["path"] == "stress.minimum_coverage.OTHER")
    assert residual["absolute_error"] == 50
    assert residual["unit"] == "native_amount"


def test_ac_mv_report_failure_receipt_and_identity(tmp_path):
    def false_cost(payload):
        result = production_runner(payload)
        result["base"]["result"]["totals"]["objective_annual"] += 1
        return result

    report = build_report(["MV-CASE-008"], false_cost)
    assert report["status"] == "FAIL"
    assert report["identity"]["frozen_production_unchanged"]
    assert report["identity"]["production"]["files"]
    assert report["summary"]["findings"] > 0
    write_report(report, tmp_path)
    assert json.loads((tmp_path / "report.json").read_text())["status"] == "FAIL"
    assert "FAIL" in (tmp_path / "report.md").read_text()


def test_ac_mv_report_cli_and_unknown_case(tmp_path):
    command = [sys.executable, "scripts/validate-sxu.py", "--output-dir", str(tmp_path)]
    success = subprocess.run(
        [*command, "--case", "MV-CASE-008"], cwd=ROOT, capture_output=True, text=True
    )
    assert success.returncode == 0, success.stderr
    assert json.loads((tmp_path / "report.json").read_text())["summary"]["passed"] == 1
    unknown = subprocess.run(
        [*command, "--case", "MISSING"], cwd=ROOT, capture_output=True, text=True
    )
    assert unknown.returncode != 0
    assert "Unknown case IDs" in unknown.stderr


def test_ac_mv_report_cli_nonzero_for_failed_comparison(tmp_path):
    # Call the actual CLI in-process with a deliberately failed production result.
    import runpy
    import validation.sxu.report as reporting

    original = reporting.build_report

    def fail(cases=None):
        def bad(_payload):
            raise RuntimeError("deliberate unavailable production runner")

        return original(["MV-CASE-008"], bad)

    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(reporting, "build_report", fail)
        patch.setattr(sys, "argv", ["validate-sxu.py", "--output-dir", str(tmp_path)])
        with pytest.raises(SystemExit) as stopped:
            runpy.run_path(str(ROOT / "scripts/validate-sxu.py"), run_name="__main__")
    assert stopped.value.code == 1
    receipt = json.loads((tmp_path / "report.json").read_text())
    assert receipt["status"] == "FAIL"
    assert "deliberate unavailable" in receipt["cases"][0]["findings"][0]["message"]


def test_ac_mv_report_retains_nonfinite_rejection(tmp_path):
    def nonfinite(payload):
        result = production_runner(payload)
        result["base"]["result"]["totals"]["funding_cost_annual"] = float("nan")
        return result

    report = build_report(["MV-CASE-008"], nonfinite)
    assert report["status"] == "FAIL"
    write_report(report, tmp_path)
    receipt = json.loads((tmp_path / "report.json").read_text())
    assert receipt["cases"][0]["production_output"]["base"]["result"]["totals"][
        "funding_cost_annual"
    ] == {"invalid_numeric": "nan"}


def test_ac_mv_compare_rejects_feasible_but_expensive_plan():
    def expensive(payload):
        output = production_runner(payload)
        base = output["base"]
        result = base["result"]
        result["flows"] = [dict(source_id="B", use_id="PAY", nominal=100.0, coverage=100.0)]
        result["totals"].update(funding_cost_annual=1.0, objective_annual=1.0)
        for row in result["sources"]:
            row.update(
                used=100.0 if row["source_id"] == "B" else 0.0,
                idle=0.0 if row["source_id"] == "B" else 100.0,
            )
        return output

    result = evaluate_case(CASES[0], expensive)
    assert result["status"] == "FAIL"
    assert any(f["path"] == "comparison.base.funding_cost_annual" for f in result["findings"])
    assert not any(f["path"].startswith("production.base") for f in result["findings"])
