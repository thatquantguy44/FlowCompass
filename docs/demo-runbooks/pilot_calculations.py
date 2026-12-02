"""Independent Decimal arithmetic for the pinned daily-funding teaching example.

No production solver, verifier or LP builder is imported. This closed-form
argument applies only to the shipped three-source/two-use zero-haircut book.
"""
import argparse
from collections import Counter
from decimal import Decimal
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
if not __debug__:
    raise RuntimeError("Pilot checks require assertions; run without -O.")
D = lambda value: Decimal(str(value))


def close(actual, expected):
    a, b = D(actual), D(expected)
    assert a.is_finite() and b.is_finite()
    assert abs(a - b) <= max(D("1e-8"), D("1e-9") * max(abs(a), abs(b))), (a, b)


def reconcile(inputs, outputs):
    """Recompute business identities and a cheapest-feasible analytical solution."""
    assert inputs["unit"] == {"currency": "USD", "amount": "USD millions", "annual_cost": "USD millions/year"}
    request, result = inputs["solve_request"], outputs["solve"]
    assert request["currency"] == "USD" and request["configuration_hash"] == result["configuration_hash"]
    c = request["configuration"]
    sources, uses = {s["id"]: s for s in c["sources"]}, {u["id"]: u for u in c["uses"]}
    assert set(sources) == {"CASH", "REPO", "REVOLVER"} and set(uses) == {"MARGIN", "BUFFER"}
    expected_lanes = {("CASH", "MARGIN"), ("CASH", "BUFFER"), ("REPO", "BUFFER"), ("REVOLVER", "MARGIN"), ("REVOLVER", "BUFFER")}
    assert len(c["compatibility"]) == 5
    assert {(r["source_id"], r["use_id"]) for r in c["compatibility"] if r["status"] == "allowed"} == expected_lanes
    assert all(s["haircut_pct"] == 0 and s["minimum"] in (0, None) and s["lot_size"] in (0, None) for s in sources.values())
    assert uses["MARGIN"]["policy"] == "hard" and uses["BUFFER"]["policy"] == "soft"
    assert uses["BUFFER"]["priority_tier"] == 2
    assert D(uses["MARGIN"]["amount"]) == 70 and D(uses["BUFFER"]["amount"]) == 50
    rates = {s: D(row["cost_bps"]) for s, row in sources.items()}
    assert rates == {"CASH": D(10), "REPO": D(45), "REVOLVER": D(120)}
    cap = {s: D(row["amount"]) for s, row in sources.items()}
    hard_gap = max(D(0), D(70) - cap["CASH"] - cap["REVOLVER"])
    summary = {"variant": inputs["variant"], "amount_unit": "USD millions", "capacity": {s: float(v) for s, v in cap.items()}, "minimum_hard_gap": float(hard_gap)}
    if hard_gap:
        assert result["status"] == "infeasible" and result["verified"] is False
        assert result["flows"] == [] and result["sources"] == [] and result["uses"] == [] and result["totals"] is None
        close(result["diagnostic"]["minimum_hard_gap"], hard_gap)
        assert inputs["contexts"] == {} and outputs["analyses"] == {}
        return {**summary, "coverage": None, "funding_cost_annual": None, "source_draw": None, "reason": "Only cash and revolver are eligible for hard margin; repo cannot close that gap."}

    assert result["status"] == "optimal" and result["verified"] is True
    assert all(result["verification"].values())
    # Cheapest cash first; reserve enough revolver for margin before funding buffer.
    cash_margin = min(cap["CASH"], D(70))
    cash_buffer = min(cap["CASH"] - cash_margin, D(50))
    revolver_margin = D(70) - cash_margin
    repo_buffer = min(cap["REPO"], D(50) - cash_buffer)
    revolver_buffer = min(cap["REVOLVER"] - revolver_margin, D(50) - cash_buffer - repo_buffer)
    expected_draw = {"CASH": cash_margin + cash_buffer, "REPO": repo_buffer, "REVOLVER": revolver_margin + revolver_buffer}
    expected_coverage = sum(expected_draw.values())
    expected_cost = sum(expected_draw[s] * rates[s] / 10000 for s in sources)
    expected_soft_gap = D(120) - expected_coverage
    drawn, covered, seen = dict.fromkeys(sources, D(0)), dict.fromkeys(uses, D(0)), set()
    cost = D(0)
    for f in result["flows"]:
        lane = f["source_id"], f["use_id"]
        assert lane in expected_lanes and lane not in seen
        seen.add(lane)
        amount = D(f["nominal"])
        assert amount >= 0
        close(f["coverage"], amount)
        drawn[lane[0]] += amount
        covered[lane[1]] += D(f["coverage"])
        cost += amount * rates[lane[0]] / 10000
    for s in sources:
        assert drawn[s] <= cap[s] + D("1e-9") * max(cap[s], D("1e-9"))
        close(drawn[s], expected_draw[s])
        reported = next(r for r in result["sources"] if r["source_id"] == s)
        for key, value in {"used": drawn[s], "capacity": cap[s], "idle": cap[s] - drawn[s]}.items():
            close(reported[key], value)
    close(covered["MARGIN"], 70)
    close(covered["BUFFER"], 50 - expected_soft_gap)
    penalty = expected_soft_gap * D(uses["BUFFER"]["shortfall_penalty_bps"]) / 10000
    totals = result["totals"]
    for key, value in {"nominal": sum(drawn.values()), "coverage": expected_coverage, "demand": D(120), "shortfall": expected_soft_gap,
                       "funding_cost_annual": expected_cost, "shortfall_penalty_annual": penalty, "objective_annual": expected_cost + penalty}.items():
        close(totals[key], value)
    close(cost, expected_cost)
    close(result["stages"][0]["weighted_shortfall"], expected_soft_gap * D(300))
    evidence = {}
    for kind, analysis in outputs["analyses"].items():
        if kind == "mismatched":
            assert inputs["contexts"][kind]["configuration_hash"] != request["configuration_hash"]
            assert analysis["status"] == "rejected_before_request" and analysis["analysis_result"] is None
            evidence[kind] = {"status": "rejected_before_request", "allocation_claim": None}
            continue
        report = analysis["analysis"]
        count = Counter(r["status"] for r in report["evidence"])
        assert count == ({"SIM": 13} if kind == "complete" else {"SIM": 10, "MISSING": 3})
        assert report["origin_authenticated"] is False and report["contains_sim"] is True
        assert report["evidence_summary"] == "INCOMPLETE_OR_CONFLICTING" and report["comparison"]["status"] == "NO_BASELINE"
        assert report["comparison"]["net_savings_horizon"] is None
        evidence[kind] = {"counts": dict(count), "analysis_hash": report["analysis_hash"], "origin_authenticated": False, "comparison": "NO_BASELINE"}
    return {**summary, "coverage": float(expected_coverage), "hard_coverage": 70, "soft_coverage": float(50 - expected_soft_gap),
            "funding_cost_annual": float(expected_cost), "shortfall_penalty_annual": float(penalty),
            "source_draw": {s: float(v) for s, v in drawn.items()}, "idle": float(sum(cap.values()) - sum(drawn.values())),
            "weighted_source_rate_bps": float(expected_cost / expected_coverage * 10000),
            "internalization_rate": float(drawn["CASH"] / expected_coverage), "evidence": evidence}


def calculate():
    rows = []
    for variant in ("base", "stress", "failure"):
        inputs = json.loads((HERE / "daily-funding/inputs" / f"{variant}.json").read_text())
        outputs = json.loads((HERE / "daily-funding/evidence/results" / f"{variant}.json").read_text())
        rows.append(reconcile(inputs, outputs))
    bridge = {"base": rows[0]["funding_cost_annual"]}
    for source, name, rate in [("CASH", "less_cash", 10), ("REPO", "more_repo", 45), ("REVOLVER", "more_revolver", 120)]:
        bridge[name] = float((D(rows[1]["source_draw"][source]) - D(rows[0]["source_draw"][source])) * D(rate) / 10000)
    bridge["stress"] = rows[1]["funding_cost_annual"]
    close(sum(D(bridge[name]) for name in ("base", "less_cash", "more_repo", "more_revolver")), bridge["stress"])
    return {"schema_version": "sxu-runbook-arithmetic/1", "method": "Independent Decimal business reconciliation and closed-form cheapest feasible draw; no LP imports.",
            "tolerance": "abs(a-b) <= max(1e-8, 1e-9*max(abs(a),abs(b))); source capacity also uses 1e-9 relative bound.",
            "cases": rows, "annual_cost_increase": float(D(rows[1]["funding_cost_annual"]) - D(rows[0]["funding_cost_annual"])),
            "cost_bridge": bridge}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="Write the independently checked calculation receipt.")
    args = parser.parse_args()
    result = calculate()
    text = json.dumps(result, indent=2) + "\n"
    if args.write:
        (HERE / "daily-funding/evidence/results/calculations.json").write_text(text)
    print(text, end="")
