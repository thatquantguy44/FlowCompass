"""Regression checks for the independent documentation arithmetic, not the solver."""
import copy
import json
from pathlib import Path
import unittest
import tempfile
import hashlib
import subprocess
import sys

from pilot_calculations import reconcile
from verify_pilot import validate_files, verify_coverage

HERE = Path(__file__).resolve().parent / "daily-funding"


def case(variant="base"):
    inputs = json.loads((HERE / "inputs" / f"{variant}.json").read_text())
    outputs = json.loads((HERE / "evidence/results" / f"{variant}.json").read_text())
    return inputs, outputs


class PilotArithmeticTests(unittest.TestCase):
    def test_closed_form_explains_cost_increase_and_lane_gap(self):
        self.assertAlmostEqual(reconcile(*case("base"))["funding_cost_annual"], .260)
        self.assertAlmostEqual(reconcile(*case("stress"))["funding_cost_annual"], .735)
        failure = reconcile(*case("failure"))
        self.assertEqual(failure["minimum_hard_gap"], 40)
        self.assertIsNone(failure["funding_cost_annual"])

    def test_rejects_invented_funding_cost(self):
        inputs, outputs = case()
        outputs["solve"]["totals"]["funding_cost_annual"] += .01
        with self.assertRaises(AssertionError):
            reconcile(inputs, outputs)

    def test_rejects_wrong_coverage_even_if_nominal_is_unchanged(self):
        inputs, outputs = case()
        outputs["solve"]["flows"][0]["coverage"] -= 1
        with self.assertRaises(AssertionError):
            reconcile(inputs, outputs)

    def test_rejects_implicitly_invented_repo_to_margin_lane(self):
        inputs, outputs = case()
        inputs["solve_request"]["configuration"]["compatibility"].append(
            dict(source_id="REPO", use_id="MARGIN", status="allowed", provenance="sim"))
        with self.assertRaises(AssertionError):
            reconcile(inputs, outputs)

    def test_rejects_silent_million_to_native_unit_change(self):
        inputs, outputs = case()
        inputs["unit"]["amount"] = "individual USD"
        with self.assertRaises(AssertionError):
            reconcile(inputs, outputs)

    def test_failure_must_not_contain_an_allocation(self):
        inputs, outputs = case("failure")
        outputs["solve"]["flows"] = copy.deepcopy(case()[1]["solve"]["flows"])
        with self.assertRaises(AssertionError):
            reconcile(inputs, outputs)

    def test_manifest_rejects_changed_checksum_and_missing_asset(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            image = root / "figure.png"
            image.write_bytes(b"original")
            entry = {"path": "figure.png", "sha256": hashlib.sha256(b"original").hexdigest()}
            validate_files(root, [entry], boundary=root)
            image.write_bytes(b"changed")
            with self.assertRaises(AssertionError): validate_files(root, [entry], boundary=root)
            image.unlink()
            with self.assertRaises(AssertionError): validate_files(root, [entry], boundary=root)

    def test_manifest_rejects_an_omitted_case(self):
        capture = json.loads((HERE / "evidence/capture.json").read_text())
        capture["cases"].remove("stress:mismatched")
        with self.assertRaises(AssertionError): verify_coverage(capture)

    def test_optimized_python_cannot_disable_the_checks(self):
        result = subprocess.run([sys.executable, "-O", str(HERE.parent / "pilot_calculations.py")], capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("require assertions", result.stderr)


if __name__ == "__main__":
    unittest.main()
