"""Service-only v2 lane-cost qualification; no HTTP or UI exposure."""

import copy
import math
import random

import pytest
from books import make_request, source, use
from test_optimizer import oracle

from sources_uses_api.lane_cost_experiment import solve_lane_cost_experiment
from sources_uses_api.optimizer import solve_request


def test_zero_lane_costs_match_the_existing_verified_model():
    request = make_request([source(), source("S2", cost_bps=300.0)])
    old = solve_request(request)
    trial = solve_lane_cost_experiment(request, [])
    assert trial["verified"] and trial["model_version"] == "sxu-lane-cost-experiment/1"
    assert trial["flows"] == old["flows"]
    assert trial["totals"]["objective_annual"] == pytest.approx(old["totals"]["objective_annual"])
    assert trial["totals"]["lane_cost_annual"] == 0


def test_lane_cost_changes_economics_and_reconciles_with_independent_hand_oracle():
    request = make_request([source(), source("S2", cost_bps=300.0)])
    base = solve_lane_cost_experiment(
        request, [{"source_id": "S1", "use_id": "U1", "cost_bps": 50.0}]
    )
    assert base["verified"] and base["flows"][0]["source_id"] == "S1"
    assert base["totals"]["funding_cost_annual"] == pytest.approx(0.9)
    assert base["totals"]["lane_cost_annual"] == pytest.approx(0.45)
    assert base["totals"]["objective_annual"] == pytest.approx(1.35)
    expensive = solve_lane_cost_experiment(
        request, [{"source_id": "S1", "use_id": "U1", "cost_bps": 300.0}]
    )
    assert expensive["verified"] and expensive["flows"][0]["source_id"] == "S2"
    assert expensive["totals"]["objective_annual"] == pytest.approx(2.7)
    assert base["experiment_hash"] != expensive["experiment_hash"]


def test_lane_cost_order_does_not_change_hash_or_solution():
    request = make_request([source(), source("S2", cost_bps=300.0)])
    costs = [
        {"source_id": "S1", "use_id": "U1", "cost_bps": 10.0},
        {"source_id": "S2", "use_id": "U1", "cost_bps": 20.0},
    ]
    a = solve_lane_cost_experiment(request, costs)
    b = solve_lane_cost_experiment(request, list(reversed(copy.deepcopy(costs))))
    assert a["experiment_hash"] == b["experiment_hash"]
    assert a["flows"] == b["flows"]


@pytest.mark.parametrize(
    "costs",
    [
        [{"source_id": "S9", "use_id": "U1", "cost_bps": 1.0}],
        [{"source_id": "S1", "use_id": "U1", "cost_bps": -1.0}],
        [{"source_id": "S1", "use_id": "U1", "cost_bps": math.inf}],
        [{"source_id": "S1", "use_id": "U1", "cost_bps": True}],
        [{"source_id": "S1", "use_id": "U1", "cost_bps": 1.0}] * 2,
    ],
)
def test_invalid_cost_inputs_fail_closed(costs):
    with pytest.raises(ValueError):
        solve_lane_cost_experiment(make_request(), costs)


def test_infeasible_experiment_has_no_partial_allocation():
    result = solve_lane_cost_experiment(make_request([source(amount=80.0)]), [])
    assert result["status"] == "infeasible" and not result["verified"]
    assert result["flows"] == [] and result["totals"] is None


@pytest.mark.parametrize("seed", range(12))
def test_experiment_matches_independent_dense_lp(seed):
    rng = random.Random(seed)
    sources = [
        source(
            f"S{i}",
            amount=float(rng.randint(20, 60)),
            cost_bps=float(rng.randint(20, 400)),
            haircut_pct=float(rng.randint(0, 15)),
        )
        for i in range(3)
    ]
    uses = [
        use(
            f"U{i}",
            amount=float(rng.randint(10, 40)),
            policy="soft",
            priority_tier=i + 1,
            shortfall_penalty_bps=float(rng.randint(50, 1000)),
        )
        for i in range(2)
    ]
    request = make_request(sources, uses)
    costs = [
        {"source_id": s["id"], "use_id": u["id"], "cost_bps": float(rng.randint(0, 100))}
        for s in sources
        for u in uses
    ]
    result = solve_lane_cost_experiment(request, costs)
    expected = oracle(
        request, {(row["source_id"], row["use_id"]): row["cost_bps"] for row in costs}
    )
    assert result["verified"]
    assert result["totals"]["objective_annual"] == pytest.approx(expected, abs=1e-6)


def test_lane_costs_do_not_override_priority_tiers():
    request = make_request(
        [source(amount=100.0)],
        [
            use("U1", amount=80.0, policy="soft", priority_tier=1, shortfall_penalty_bps=1.0),
            use("U2", amount=80.0, policy="soft", priority_tier=2, shortfall_penalty_bps=1000.0),
        ],
    )
    result = solve_lane_cost_experiment(
        request, [{"source_id": "S1", "use_id": "U1", "cost_bps": 1000.0}]
    )
    assert result["verified"]
    coverage = {flow["use_id"]: flow["coverage"] for flow in result["flows"]}
    assert coverage["U1"] == pytest.approx(80.0)
    assert coverage["U2"] == pytest.approx(20.0)


def test_rejects_cost_for_denied_pair_and_changed_input_hash():
    denied = make_request(
        rules=[
            {
                "source_id": "S1",
                "use_id": "U1",
                "status": "denied",
                "note": "",
                "provenance": "user_input",
            }
        ]
    )
    with pytest.raises(ValueError):
        solve_lane_cost_experiment(denied, [{"source_id": "S1", "use_id": "U1", "cost_bps": 1.0}])
    request = make_request()
    request.configuration.sources[0].amount = 99
    with pytest.raises(ValueError, match="hash"):
        solve_lane_cost_experiment(request, [])
