"""Lane-aware baseline economics are checked against a hand-calculated example."""

import copy

import pytest
from pydantic import ValidationError
from test_analysis import example
from test_lane_cost_v2 import lane, make_v2

from sources_uses_api.analysis import analyze_request
from sources_uses_api.analysis_contracts import LaneAnalysisRequest


def lane_example():
    payload = example()
    request = make_v2([lane()])
    payload["api_schema_version"] = "sxu-analysis/2"
    payload["solve_request"] = request.model_dump(mode="json")
    payload["context"]["configuration_hash"] = request.configuration_hash
    payload["context"]["baseline"]["configuration_hash"] = request.configuration_hash
    return payload


def test_baseline_and_proposed_include_declared_lane_cost():
    result = analyze_request(LaneAnalysisRequest.model_validate(lane_example()))
    comparison = result["analysis"]["comparison"]
    assert comparison["status"] == "COMPARABLE"
    assert comparison["baseline_cost_annual"] == pytest.approx(2.7)
    assert comparison["proposed_cost_annual"] == pytest.approx(1.35)
    assert comparison["modeled_savings_horizon"] == pytest.approx((2.7 - 1.35) * 30 / 365)


def test_baseline_is_invalid_when_lane_identity_changes():
    data = lane_example()
    data["context"]["baseline"]["configuration_hash"] = "0" * 64
    result = analyze_request(LaneAnalysisRequest.model_validate(data))
    assert result["analysis"]["comparison"]["status"] == "INVALID_BASELINE"


def test_version_mixing_rejected():
    data = lane_example()
    data["api_schema_version"] = "sxu-analysis/1"
    with pytest.raises(ValidationError):
        LaneAnalysisRequest.model_validate(copy.deepcopy(data))
