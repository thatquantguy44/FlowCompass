"""Check pilot case coverage and every manifest checksum; --refresh resets visual review."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import sys
from datetime import datetime, timezone
from pilot_calculations import calculate

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
CHAPTERS = [HERE / "funding-model-foundations", HERE / "daily-funding"]
CASES = {"base", "stress", "failure", *[f"{v}:{k}" for v in ("base", "stress") for k in ("complete", "partial", "mismatched")]}
sha = lambda file: hashlib.sha256(file.read_bytes()).hexdigest()


def verify_coverage(capture):
    assert set(capture["cases"]) == CASES and len(capture["cases"]) == 9
    assert len(capture["screenshots"]) == 10
    assert capture["console_errors"] == []
    assert all(value == "pass" for value in capture["checks"].values())


def validate_files(base, entries, boundary=ROOT):
    assert entries and len({e["path"] for e in entries}) == len(entries)
    for entry in entries:
        assert not Path(entry["path"]).is_absolute()
        file = (base / entry["path"]).resolve()
        assert file.is_relative_to(boundary.resolve()) and file.is_file(), entry["path"]
        assert sha(file) == entry["sha256"], f'Checksum mismatch: {entry["path"]}'


def refresh(capture):
    shared = [HERE / name for name in ["pilot-baseline.json", "capture-pilot.spec.ts", "playwright.config.ts", "pilot_calculations.py", "plot_pilot.py", "test_pilot.py", "verify_pilot.py"]]
    baseline = json.loads((HERE / "pilot-baseline.json").read_text())
    figures = json.loads((HERE / "daily-funding/evidence/figures.json").read_text())
    sources = [ROOT / row["path"] for row in baseline["source_files"]]
    for chapter in CHAPTERS:
        main = (chapter / "README.md").read_text().split("<!-- walkthrough:start -->")[1].split("<!-- walkthrough:end -->")[0]
        words = len(re.findall(r"\b[\w’−]+\b", re.sub(r"\]\([^)]*\)", "]", main)))
        estimate = round(words / 130 + 2, 2)
        assert 5 <= estimate <= 10, (chapter.name, words, estimate)
        files = [chapter / "README.md", *shared, *sources]
        files += [f for f in (HERE / "daily-funding").rglob("*") if f.is_file() and f.name not in ("README.md", "manifest.json")]
        files += list((HERE / "funding-model-foundations/assets").glob("*.png"))
        entries = [{"path": os.path.relpath(f, chapter), "sha256": sha(f)} for f in sorted(set(files))]
        manifest = {"schema_version": "sxu-runbook-manifest/1", "chapter": chapter.name,
            "generated_at": datetime.now(timezone.utc).isoformat(), "application_revision": baseline["application_revision"],
            "capture_revision": capture["source_revision"], "capture_dirty_tree": capture["dirty_tree"],
            "model_version": capture["model_version"], "contracts": ["1.0.0", "sxu-analysis/1", "sxu-context/1"],
            "fixture_versions": ["sxu-demo-packs/1", "sxu-daily-funding-evidence/1"], "unit": baseline["unit"],
            "decision_as_of": capture["decision_as_of"], "evidence_clocks": {"effective": "2026-11-27T08:30:00Z", "captured": "2026-11-27T08:45:00Z", "expires": "2026-11-27T12:00:00Z"},
            "captured_environment": capture["environment"], "plot_environment": figures["environment"],
            "cases": capture["cases"], "screenshots": capture["screenshots"],
            "timing": {"status": "estimate only; human rehearsal pending", "main_path_words": words, "assumed_words_per_minute": 130, "figure_navigation_minutes": 2, "estimated_minutes": estimate, "human_rehearsal_measured": False},
            "review": {"numerical": "pass: independent Decimal arithmetic and mutation regressions", "visual": "pending: open every image after refresh", "domain_reviewer": None, "second_reader": None, "human_signoff": "pending"},
            "commands": [capture["command"], "python3 docs/demo-runbooks/pilot_calculations.py --write", "python3 -m unittest discover -s docs/demo-runbooks -p test_pilot.py", "python3 docs/demo-runbooks/plot_pilot.py", "python3 docs/demo-runbooks/verify_pilot.py", "npm run docs:check"],
            "limitations": [*capture["limitations"], "Existing generic workspace USD labels do not carry the gallery million scale; captions and units declare it explicitly.", "Two existing React Router warnings are retained in the capture receipt.", "No Python lockfile exists; exact service package versions are recorded, and npm lockfile bytes are checksummed.", "Manifests exclude their own bytes to avoid circular checksums; this is identity evidence, not authentication."],
            "files": entries}
        output = chapter / "evidence/manifest.json"
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(manifest, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()
    calculate()
    capture = json.loads((HERE / "daily-funding/evidence/capture.json").read_text())
    verify_coverage(capture)
    if args.refresh: refresh(capture)
    for chapter in CHAPTERS:
        manifest = json.loads((chapter / "evidence/manifest.json").read_text())
        validate_files(chapter, manifest["files"])
        print(f'{chapter.name}: {len(manifest["files"])} artifact/source checksums valid; estimated walkthrough {manifest["timing"]["estimated_minutes"]} minutes; human review pending.')
