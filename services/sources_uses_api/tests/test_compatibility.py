import json
from pathlib import Path

import pytest

from sources_uses_api.compatibility import compatibility_decision

VECTORS = json.loads(
    (
        Path(__file__).resolve().parents[3]
        / "contracts/sources_uses/fixtures/compatibility-vectors.json"
    ).read_text()
)


@pytest.mark.parametrize("case", VECTORS)
def test_cross_language_vectors(case):
    assert compatibility_decision(**case["input"]) == case["expected"]


def test_missing_rule_never_implies_authority():
    assert not compatibility_decision("USD", "USD", "A", "A", None)["allowed"]
