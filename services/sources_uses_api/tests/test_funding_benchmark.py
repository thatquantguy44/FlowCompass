"""Scale/permutation regression against an analytical funding-cost oracle."""
import importlib.util
from pathlib import Path

import pytest

from sources_uses_api.optimizer import solve_request

spec = importlib.util.spec_from_file_location("benchmark_sxu", Path(__file__).resolve().parents[3] / "scripts/benchmark-sxu.py")
benchmark = importlib.util.module_from_spec(spec)
spec.loader.exec_module(benchmark)


@pytest.mark.parametrize("scale", [1e-6, 1.0, 1e6])
def test_scaled_and_permuted_funding_matches_analytical_cost(scale):
    request, oracle = benchmark.workload(8, scale)
    reverse, reverse_oracle = benchmark.workload(8, scale, reverse=True)
    assert request.configuration_hash == reverse.configuration_hash
    assert reverse_oracle == oracle
    for candidate in [request, reverse]:
        result = solve_request(candidate)
        benchmark.check_result(result, oracle, 8 * 90 * scale)
        assert all(result["verification"].values())


def test_more_capacity_cannot_raise_optimal_funding_cost():
    request, oracle = benchmark.workload(8)
    result = solve_request(request)
    changed = request.configuration.model_copy(deep=True)
    changed.sources[0].amount += 100
    updated = request.model_copy(update={"configuration": changed, "configuration_hash": benchmark.configuration_hash(changed)})
    improved = solve_request(updated)
    assert result["verified"] and improved["verified"]
    assert improved["totals"]["funding_cost_annual"] <= oracle
    assert improved["totals"]["coverage"] == result["totals"]["coverage"]


def test_intraday_demo_vectors_reproduce_service_outcomes():
    import json
    from sources_uses_api.contracts import SolveRequest
    vectors = json.loads((Path(__file__).resolve().parents[3] / "contracts/sources_uses/fixtures/intraday-demo-vectors.json").read_text())
    for vector in vectors:
        result = solve_request(SolveRequest.model_validate(vector["request"]))
        expected = vector["result"]
        assert result["request_hash"] == expected["request_hash"]
        assert result["status"] == expected["status"]
        assert result["verified"] == expected["verified"]
        if expected["totals"]:
            assert result["totals"] == pytest.approx(expected["totals"])
        else:
            assert result["flows"] == [] and result["totals"] is None
            assert result["diagnostic"]["minimum_hard_gap"] == pytest.approx(30)
