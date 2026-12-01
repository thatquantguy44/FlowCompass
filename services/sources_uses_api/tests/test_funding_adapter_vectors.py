"""The JS adapter's pinned request must reproduce verified native-unit funding."""
import json
from pathlib import Path

import pytest

from sources_uses_api.contracts import SolveRequest
from sources_uses_api.optimizer import solve_request


def test_funding_adapter_native_unit_result():
    vector = json.loads((Path(__file__).resolve().parents[3] / "contracts/funding_adapter/fixtures/funding-adapter-solve.json").read_text())
    result = solve_request(SolveRequest.model_validate(vector["request"]))
    assert result["verified"] and result["status"] == "optimal"
    assert result["request_hash"] == vector["result"]["request_hash"]
    assert result["totals"]["coverage"] == pytest.approx(140000)
    assert result["totals"]["shortfall"] == pytest.approx(0)
    assert result["totals"]["funding_cost_annual"] == pytest.approx(780)
    assert {(r["source_id"], r["use_id"]) for r in result["flows"]} == {("CASH", "PAYROLL"), ("LINE", "SETTLEMENT")}
