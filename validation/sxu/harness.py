"""Comparison harness. Only this boundary imports the public product operation."""

from copy import deepcopy
from fractions import Fraction
import hashlib
import json
from pathlib import Path

from validation.sxu.checks import (
    Checks,
    entity_checks,
    flow_metrics,
    production_summaries,
    stage_checks,
)
from validation.sxu.exact import anchors
from validation.sxu.reference import minimum_hard_gap, solve_decision

CASES = Path(__file__).with_name("cases.json")


def load_cases():
    return json.loads(CASES.read_text())["cases"]


def production_runner(payload):
    # These imports deliberately live in the harness, never the reference/checks.
    from sources_uses_api.decision import decision_request
    from sources_uses_api.decision_contracts import DecisionRequest

    expected = (
        Path(__file__).resolve().parents[2]
        / "services/sources_uses_api/src/sources_uses_api/decision.py"
    )
    if Path(decision_request.__code__.co_filename).resolve() != expected:
        raise RuntimeError("Production entry point is not from this checkout; rerun setup:sxu")
    return decision_request(DecisionRequest.model_validate(payload))


def _path(value, path):
    for part in path.split("."):
        value = value[part]
    return value


def _measure_solution(book, result, checks, tag, *, production=False):
    status = result["status"]
    if status != "optimal":
        if status in ("unverified", "limit", "error"):
            checks.problem(
                tag + ".status", "Inconclusive solver/verification outcome", "numerical_ambiguity"
            )
        if status not in ("infeasible", "unverified", "limit", "error", "unbounded"):
            checks.problem(tag + ".status", "Unrecognized solution status")
        if result.get("flows"):
            checks.problem(tag, "A non-optimal result contains allocation flows")
        if production:
            checks.equal(tag + ".verified", result["verified"], False)
            checks.equal(tag + ".totals", result["totals"], None)
        return dict(status=status)
    if production:
        checks.equal(tag + ".verified", result["verified"], True)
        for name in ("business_passed", "lp_primal_passed", "lp_dual_passed"):
            checks.equal(tag + ".verification." + name, result["verification"][name], True)
    metrics = flow_metrics(book, result["flows"], checks, tag)
    stage_checks(book, result["stages"], metrics, checks, tag + ".stages")
    if production:
        production_summaries(book, result, metrics, checks, tag)
    return metrics


def _compare_optima(reference, observed, checks, path):
    category = (
        "numerical_ambiguity"
        if observed["status"] in ("unverified", "limit", "error")
        else "unresolved_disagreement"
    )
    checks.equal(path + ".status", observed["status"], reference["status"], category=category)
    if reference["status"] != "optimal" or observed["status"] != "optimal":
        return
    checks.equal(path + ".tier_ids", sorted(observed["stages"]), sorted(reference["stages"]))
    for tier, target in reference["stages"].items():
        checks.equal(
            path + ".priority." + tier,
            observed["stages"].get(tier),
            target,
            unit="weighted_native_amount_bps",
            category="unresolved_disagreement",
        )
    # Per-use soft coverage/flows need not match within an equivalent optimum.
    for key in ("funding_cost_annual", "shortfall_penalty_annual", "objective_annual"):
        checks.equal(
            path + "." + key,
            observed[key],
            reference[key],
            unit="annual_cost",
            category="unresolved_disagreement",
        )


def _measure_frontier(book, specification, report, base_metrics, checks, path, production):
    measured = {}
    points = report["points"]
    checks.equal(path + ".targets", [p["target_pct"] for p in points], specification["targets_pct"])
    base_id = next(
        s["id"] for s in specification["scenarios"] if all(v == 1 for v in s["retained"].values())
    )
    checks.equal(path + ".base_id", report["base_scenario_id"], base_id)
    if production:
        checks.equal(
            path + ".cost_basis",
            report["cost_basis"],
            "annual_reservation_charge_plus_base_drawn_funding",
        )
    for point in points:
        key = (
            str(int(point["target_pct"]))
            if float(point["target_pct"]).is_integer()
            else str(point["target_pct"])
        )
        tag = path + "." + key
        if key in measured:
            checks.problem(tag, "Duplicate frontier target")
        measured[key] = dict(status=point["status"])
        if point["status"] != "optimal":
            if point["status"] in ("unverified", "limit", "error"):
                checks.problem(
                    tag + ".status", "Inconclusive frontier outcome", "numerical_ambiguity"
                )
            if point["reservations"] or point["scenarios"]:
                checks.problem(tag, "Non-optimal point exposes a recommendation")
            if production:
                checks.equal(tag + ".verified", point["verified"], False)
                for cost in (
                    "total_cost_annual",
                    "base_funding_cost_annual",
                    "reservation_cost_annual",
                ):
                    checks.equal(tag + "." + cost, point[cost], None)
            continue
        if production:
            checks.equal(tag + ".verified", point["verified"], True)
            for name in ("primal", "dual", "business"):
                checks.equal(tag + ".verification." + name, point["verification"][name], True)
        reserve = {r["source_id"]: r["nominal"] for r in point["reservations"]}
        checks.equal(
            tag + ".reserve_ids", sorted(reserve), sorted(s["id"] for s in book["sources"])
        )
        checks.equal(tag + ".reserve_count", len(reserve), len(point["reservations"]), unit="count")
        for source in book["sources"]:
            y = reserve[source["id"]]
            checks.bound(
                tag + ".reservation_upper." + source["id"], y, source["amount"], context="frontier"
            )
            if y < 0:
                checks.problem(tag, "Reservation must be nonnegative")
        scenarios = {s["id"]: s for s in point["scenarios"]}
        checks.equal(
            tag + ".scenario_ids",
            sorted(scenarios),
            sorted(s["id"] for s in specification["scenarios"]),
        )
        checks.equal(tag + ".scenario_count", len(scenarios), len(point["scenarios"]), unit="count")
        base_cost = None
        for scenario in specification["scenarios"]:
            reported = scenarios[scenario["id"]]
            capacities = {sid: y * scenario["retained"][sid] for sid, y in reserve.items()}
            floor = (
                {
                    u["id"]: u["amount"] * point["target_pct"] / 100
                    for u in book["uses"]
                    if u["policy"] == "soft"
                }
                if scenario["id"] != base_id
                else None
            )
            metrics = flow_metrics(
                book,
                reported["flows"],
                checks,
                tag + ".scenario." + scenario["id"],
                capacities=capacities,
                floor=floor,
                context="frontier",
            )
            if scenario["id"] == base_id:
                base_cost = metrics["funding_cost_annual"]
                for tier, target in base_metrics["stages"].items():
                    checks.equal(
                        tag + ".base_priority." + tier,
                        metrics["stages"][tier],
                        target,
                        context="frontier",
                        unit="weighted_native_amount_bps",
                    )
            if production:
                for field in ("coverage", "shortfall"):
                    checks.equal(
                        tag + ".scenario." + scenario["id"] + "." + field,
                        reported[field],
                        metrics[field],
                        context="frontier",
                    )
        charge = sum(
            reserve[sid] * specification["reservation_cost_bps"][sid] / 10000 for sid in reserve
        )
        total = charge + base_cost
        measured[key].update(
            reserved=reserve,
            reservation_cost_annual=charge,
            base_funding_cost_annual=base_cost,
            total_cost_annual=total,
        )
        if production:
            for field in (
                "reservation_cost_annual",
                "base_funding_cost_annual",
                "total_cost_annual",
            ):
                checks.equal(
                    tag + "." + field,
                    point[field],
                    measured[key][field],
                    context="frontier",
                    unit="annual_cost",
                )
    return measured


def _check_expected_book(expected, actual, checks, path):
    # Descriptive note/provenance text is outside mathematical comparison.
    for population in ("sources", "uses"):
        checks.equal(
            path + "." + population,
            sorted(actual[population], key=lambda r: r["id"]),
            sorted(expected[population], key=lambda r: r["id"]),
        )
    normalized = lambda book: sorted(
        (r["source_id"], r["use_id"], r["status"]) for r in book["compatibility"]
    )
    checks.equal(path + ".eligibility", normalized(actual), normalized(expected))


def evaluate_case(case, runner=production_runner):
    checks = Checks()
    payload = deepcopy(case["request"])
    book = payload["solve_request"]["configuration"]
    reference = observed = None
    ref_metrics, prod_metrics, exact = {}, {}, []
    try:
        reference = solve_decision(deepcopy(payload))
        for name in ("base", "timed", "permission"):
            solution = reference[name]
            if solution is not None:
                scenario_book = solution.get("book", book)
                ref_metrics[name] = _measure_solution(
                    scenario_book, solution, checks, "reference." + name
                )
        if ref_metrics["base"]["status"] == "infeasible":
            ref_metrics["base"]["minimum_hard_gap"] = minimum_hard_gap(book)
        if reference["frontier"]:
            ref_metrics["frontier"] = _measure_frontier(
                book,
                payload["frontier"],
                reference["frontier"],
                ref_metrics["base"],
                checks,
                "reference.frontier",
                False,
            )
    except Exception as error:
        checks.problem("reference", f"{type(error).__name__}: {error}", "reference_defect")
    try:
        observed = runner(deepcopy(payload))
    except Exception as error:
        checks.problem(
            "production",
            f"{type(error).__name__}: {error}",
            "input_contract_defect" if isinstance(error, ValueError) else "unresolved_disagreement",
        )
    if observed is not None and reference is not None:
        try:
            checks.equal("production.origin_authenticated", observed["origin_authenticated"], False)
            for name in ("base", "timed", "permission"):
                expected = reference[name]
                if expected is None:
                    checks.equal("production." + name, observed[name], None)
                    continue
                actual = observed[name]
                scenario_book = expected.get("book", book)
                _check_expected_book(
                    scenario_book,
                    actual["request"]["configuration"],
                    checks,
                    "production." + name + ".derived_request",
                )
                prod_metrics[name] = _measure_solution(
                    scenario_book, actual["result"], checks, "production." + name, production=True
                )
                _compare_optima(ref_metrics[name], prod_metrics[name], checks, "comparison." + name)
                checks.equal(
                    "production." + name + ".entity_verified",
                    actual["entities"]["verified"],
                    actual["result"]["status"] == "optimal" and actual["result"]["verified"],
                )
                checks.equal(
                    "production." + name + ".permission_authenticated",
                    actual["entities"]["permission_authenticated"],
                    False,
                )
                entity_checks(
                    scenario_book,
                    actual["entities"]["rows"],
                    prod_metrics[name],
                    checks,
                    "production." + name + ".entities",
                )
                if name == "permission":
                    checks.equal(
                        "production.permission.authenticated",
                        actual["permission_authenticated"],
                        False,
                    )
                if name == "timed":
                    excluded = sorted(
                        (p["source_id"], p["use_id"]) for p in actual["excluded_lanes"]
                    )
                    checks.equal(
                        "production.timed.excluded_pairs", excluded, expected["excluded_pairs"]
                    )
                if (
                    expected["status"] == "optimal"
                    and actual["result"]["status"] == "optimal"
                    and expected["flows"] != actual["result"]["flows"]
                ):
                    checks.observations.append(
                        dict(
                            path=name,
                            classification="equivalent_optimum_candidate",
                            message="Flows differ; equivalence is accepted only if all feasibility, priority, objective and anchor checks pass.",
                        )
                    )
            if prod_metrics["base"]["status"] == "infeasible":
                diagnostic = observed["base"]["result"].get("diagnostic")
                prod_metrics["base"]["minimum_hard_gap"] = (
                    diagnostic["minimum_hard_gap"] if diagnostic else None
                )
                checks.equal(
                    "comparison.base.minimum_hard_gap",
                    prod_metrics["base"]["minimum_hard_gap"],
                    ref_metrics["base"]["minimum_hard_gap"],
                )
            if reference["frontier"]:
                # Product reservations are checked against reference-computed base priority optima.
                prod_metrics["frontier"] = _measure_frontier(
                    book,
                    payload["frontier"],
                    observed["frontier"],
                    ref_metrics["base"],
                    checks,
                    "production.frontier",
                    True,
                )
                for target, ref in ref_metrics["frontier"].items():
                    actual = prod_metrics["frontier"][target]
                    checks.equal(
                        "comparison.frontier." + target + ".status",
                        actual["status"],
                        ref["status"],
                        category="unresolved_disagreement",
                    )
                    if actual["status"] == ref["status"] == "optimal":
                        checks.equal(
                            "comparison.frontier." + target + ".objective",
                            actual["total_cost_annual"],
                            ref["total_cost_annual"],
                            context="frontier",
                            unit="annual_cost",
                            category="unresolved_disagreement",
                        )
            else:
                checks.equal("production.frontier", observed["frontier"], None)
        except Exception as error:
            checks.problem(
                "comparison",
                f"Malformed/incomplete comparison: {type(error).__name__}: {error}",
                "unresolved_disagreement",
            )
    for path, expected in anchors(case["id"]):
        exact.append(
            dict(
                path=path,
                expected_fraction=str(expected) if isinstance(expected, Fraction) else None,
                expected=float(expected) if isinstance(expected, Fraction) else expected,
            )
        )
        for side, metrics in [("reference", ref_metrics), ("production", prod_metrics)]:
            try:
                actual = _path(metrics, path)
                checks.equal(
                    f"exact.{side}.{path}",
                    actual,
                    float(expected) if isinstance(expected, Fraction) else expected,
                    context="frontier" if path.startswith("frontier.") else "legacy",
                    unit="annual_cost" if "cost" in path else "native_amount",
                    category=(
                        "reference_defect" if side == "reference" else "unresolved_disagreement"
                    ),
                )
            except (KeyError, TypeError):
                checks.problem(
                    f"exact.{side}.{path}",
                    "Exact observable unavailable",
                    "reference_defect" if side == "reference" else "unresolved_disagreement",
                )
    for finding in checks.findings:
        if (
            finding["path"].startswith("reference.")
            and finding["classification"] == "implementation_defect"
        ):
            finding["classification"] = "reference_defect"
    passed = not checks.findings
    return dict(
        case_id=case["id"],
        title=case["title"],
        status="PASS" if passed else "FAIL",
        request=payload,
        input_sha256=hashlib.sha256(
            json.dumps(payload, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()
        ).hexdigest(),
        exact_anchors=exact,
        reference_metrics=ref_metrics,
        production_metrics=prod_metrics,
        residuals=checks.residuals,
        findings=checks.findings,
        observations=[
            {
                **o,
                "classification": "equivalent_optimum" if passed else "unresolved_flow_difference",
            }
            for o in checks.observations
        ],
        reference_output=reference,
        production_output=observed,
    )
