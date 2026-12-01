"""Deterministic funding-service benchmark with an independent aggregate-cost oracle."""
import argparse
import json
import math
import platform
import statistics
import subprocess
from pathlib import Path
from time import perf_counter

import numpy
import scipy

from sources_uses_api.contracts import ConfigurationContent, SolveRequest, configuration_hash
from sources_uses_api.optimizer import solve_request
from sources_uses_api.problem import build_problem

ROOT = Path(__file__).resolve().parents[1]


def workload(size, scale=1.0, reverse=False):
    """Fully eligible fictional hard uses; cheapest aggregate capacity is optimal."""
    template = json.loads((ROOT / "contracts/sources_uses/fixtures/solver-vectors.json").read_text())[0]["request"]
    content = template["configuration"]
    source, use = content["sources"][0], content["uses"][0]
    content["sources"] = [dict(source, id=f"S{i:04}", amount=100.0 * scale, cost_bps=float(10 + i), haircut_pct=0.0) for i in range(size)]
    content["uses"] = [dict(use, id=f"U{i:04}", amount=90.0 * scale, policy="hard") for i in range(size)]
    content["compatibility"] = [dict(source_id=s["id"], use_id=u["id"], status="allowed", note="Fictional benchmark eligibility", provenance="sim") for s in content["sources"] for u in content["uses"]]
    for row in [*content["sources"], *content["uses"]]:
        row["provenance"] = "sim"
    if reverse:
        for key in ["sources", "uses", "compatibility"]:
            content[key].reverse()
    config = ConfigurationContent.model_validate(content)
    request = SolveRequest(api_schema_version="1.0.0", currency="USD", configuration=config, configuration_hash=configuration_hash(config))
    remaining = size * 90.0 * scale
    oracle = 0.0
    for i in range(size):
        draw = min(remaining, 100.0 * scale)
        oracle += draw * (10 + i) / 10000
        remaining -= draw
    return request, oracle


def check_result(result, expected_cost, expected_coverage):
    if not result["verified"] or result["status"] != "optimal":
        raise AssertionError("Benchmark solve failed verification")
    for actual, expected in [(result["totals"]["funding_cost_annual"], expected_cost), (result["totals"]["coverage"], expected_coverage)]:
        if not math.isclose(actual, expected, rel_tol=1e-9, abs_tol=1e-7):
            raise AssertionError(f"Benchmark oracle mismatch: {actual} != {expected}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sizes", type=int, nargs="+", default=[8, 32, 50])
    parser.add_argument("--repeats", type=int, default=3)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if not 1 <= args.repeats <= 20 or any(not 1 <= n <= 50 for n in args.sizes):
        parser.error("repeats must be 1..20 and sizes 1..50")
    rows = []
    for size in args.sizes:
        request, oracle = workload(size)
        built = build_problem(request, [], tier=None)
        # Warm-up excludes import and first-solve startup from measured samples.
        check_result(solve_request(request), oracle, size * 90)
        samples = []
        for _ in range(args.repeats):
            started = perf_counter()
            result = solve_request(request)
            samples.append(perf_counter() - started)
            check_result(result, oracle, size * 90)
        rows.append(dict(size=size, variables=len(built.problem.objective), rows=built.problem.matrix.shape[0], nonzeros=built.problem.matrix.nnz,
                         configuration_hash=request.configuration_hash, oracle_cost=oracle, verified=True,
                         samples_seconds=samples, median_seconds=statistics.median(samples)))
    receipt = dict(schema_version="sxu-funding-benchmark/1", source_revision=subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
                   working_tree_dirty=bool(subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT, text=True).strip()),
                   python=platform.python_version(), scipy=scipy.__version__, numpy=numpy.__version__, platform=platform.platform(), backend="scipy-highs",
                   scope="Fictional Python funding-service wall time including verification; excludes HTTP/browser/provider latency. No production SLO.", results=rows)
    text = json.dumps(receipt, indent=2)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(text + "\n")
    print(text)


if __name__ == "__main__":
    main()
