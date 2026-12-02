#!/usr/bin/env python3
"""Run frozen-rule independent validation and emit inspectable evidence."""
import argparse
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from validation.sxu.report import build_report, write_report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--case", action="append", dest="cases", help="Case ID; repeat to select several"
    )
    parser.add_argument("--output-dir", default=".data/model-validation")
    args = parser.parse_args()
    try:
        report = build_report(args.cases)
    except ValueError as error:
        parser.error(str(error))
    write_report(report, args.output_dir)
    for case in report["cases"]:
        print(f"{case['case_id']}: {case['status']} ({len(case['findings'])} findings)")
    print(f"{report['status']}: {Path(args.output_dir)/'report.md'} and report.json")
    return 0 if report["status"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
