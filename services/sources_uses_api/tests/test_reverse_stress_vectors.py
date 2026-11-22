"""Independently constructed absolute books used by the browser stress tests."""

import json
from copy import deepcopy
from pathlib import Path

import pytest

from sources_uses_api.contracts import (
    ConfigurationContent,
    LaneCost,
    LaneSolveRequest,
    lane_configuration_hash,
)
from sources_uses_api.optimizer import solve_request

FIXTURES = Path(__file__).resolve().parents[3] / "contracts/sources_uses/fixtures"


@pytest.mark.parametrize("label", ["partial", "failed", "recovery"])
def test_lane_stress_fixture_matches_an_independently_constructed_book(label):
    base = json.loads((FIXTURES / "lane-cost-v2-vectors.json").read_text())[0]["request"]
    row = json.loads((FIXTURES / "reverse-stress-v2-vectors.json").read_text())[label]
    request = deepcopy(base)
    for source, amount in zip(
        request["configuration"]["sources"], row["source_amounts"], strict=True
    ):
        source["amount"] = amount
    request["configuration_hash"] = lane_configuration_hash(
        ConfigurationContent.model_validate(request["configuration"]),
        [LaneCost.model_validate(lane) for lane in request["lane_costs"]],
    )
    result = solve_request(LaneSolveRequest.model_validate(request))
    assert result["request_hash"] == row["request_hash"]
    assert result["configuration_hash"] == row["configuration_hash"]
    assert result["status"] == row["result"]["status"]
    assert result["verified"] == row["result"]["verified"]
    if result["totals"] is not None:
        assert result["totals"] == pytest.approx(row["result"]["totals"])
        assert result["flows"] == row["result"]["flows"]
    else:
        assert result["diagnostic"]["minimum_hard_gap"] == pytest.approx(90)
