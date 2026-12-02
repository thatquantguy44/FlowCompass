"""Original-unit checks derived from records and flows, not reference LP matrices.

The provisional thresholds reproduce the frozen model's current reporting and
bound-check policies. Every comparison records its absolute residual and limit.
"""

import math


class Checks:
    def __init__(self):
        self.residuals = []
        self.findings = []
        self.observations = []

    def problem(self, path, message, category="implementation_defect"):
        self.findings.append(dict(path=path, classification=category, message=message))

    def equal(
        self,
        path,
        actual,
        expected,
        *,
        context="legacy",
        unit="native_amount",
        category="implementation_defect",
    ):
        if isinstance(expected, (int, float)) and not isinstance(expected, bool):
            valid = (
                isinstance(actual, (int, float))
                and not isinstance(actual, bool)
                and math.isfinite(actual)
                and math.isfinite(expected)
            )
            delta = abs(actual - expected) if valid else None
            tolerance = (
                max(1e-9 if context == "frontier" else 1e-8, 1e-9 * max(abs(actual), abs(expected)))
                if valid
                else None
            )
            passed = valid and delta <= tolerance
            self.residuals.append(
                dict(
                    path=path,
                    kind="equality",
                    unit=unit,
                    actual=actual if valid else None,
                    expected=expected,
                    absolute_error=delta,
                    relative_error=delta / abs(expected) if valid and expected != 0 else None,
                    tolerance=tolerance,
                    passed=bool(passed),
                )
            )
        else:
            passed = type(actual) is type(expected) and actual == expected
        if not passed:
            self.problem(path, f"Expected {expected!r}; observed {actual!r}", category)

    def bound(self, path, actual, limit, *, lower=False, context="legacy", unit="native_amount"):
        tolerance = (
            1e-9 * max(1, abs(limit)) if context == "frontier" else 1e-9 * max(abs(limit), 1e-9)
        )
        valid = (
            isinstance(actual, (int, float))
            and not isinstance(actual, bool)
            and math.isfinite(actual)
        )
        violation = max(0, limit - actual if lower else actual - limit) if valid else None
        passed = valid and violation <= tolerance
        self.residuals.append(
            dict(
                path=path,
                kind="lower_bound" if lower else "upper_bound",
                unit=unit,
                actual=actual if valid else None,
                expected=limit,
                absolute_error=violation,
                relative_error=violation / abs(limit) if valid and limit != 0 else None,
                tolerance=tolerance,
                passed=bool(passed),
            )
        )
        if not passed:
            self.problem(
                path, f"{'Lower' if lower else 'Upper'} bound {limit!r} violated by {actual!r}"
            )


def flow_metrics(book, flows, checks, path, *, capacities=None, floor=None, context="legacy"):
    sources, uses = {s["id"]: s for s in book["sources"]}, {u["id"]: u for u in book["uses"]}
    declarations = {(r["source_id"], r["use_id"]): r["status"] for r in book["compatibility"]}
    used, covered = dict.fromkeys(sources, 0.0), dict.fromkeys(uses, 0.0)
    seen, funding, internal, unclassified = set(), [], [], []
    for i, row in enumerate(flows):
        tag = f"{path}.flow[{i}]"
        pair = row.get("source_id"), row.get("use_id")
        if pair[0] not in sources or pair[1] not in uses or pair in seen:
            checks.problem(tag, "Unknown or duplicate flow reference")
            continue
        seen.add(pair)
        s, u = sources[pair[0]], uses[pair[1]]
        if declarations.get(pair) != "allowed" or s["currency"] != u["currency"]:
            checks.problem(tag, "Flow has no effective allowed lane")
        nominal = row.get("nominal")
        if (
            not isinstance(nominal, (int, float))
            or isinstance(nominal, bool)
            or not math.isfinite(nominal)
            or nominal < 0
        ):
            checks.problem(tag, "Flow nominal must be finite and nonnegative")
            continue
        coverage = nominal * (100 - s["haircut_pct"]) / 100
        checks.equal(tag + ".coverage", row.get("coverage"), coverage, context=context)
        for owner in [s, u]:
            if owner["maximum"] is not None:
                checks.bound(tag + ".ticket", nominal, owner["maximum"], context=context)
        used[s["id"]] += nominal
        covered[u["id"]] += coverage
        funding.append(nominal * s["cost_bps"] / 10000)
        if s["internality"] == "internal":
            internal.append(coverage)
        if s["internality"] == "unclassified":
            unclassified.append(coverage)
    for sid, s in sources.items():
        checks.bound(
            f"{path}.capacity.{sid}",
            used[sid],
            s["amount"] if capacities is None else capacities[sid],
            context=context,
        )
    for uid, u in uses.items():
        checks.bound(f"{path}.demand.{uid}", covered[uid], u["amount"], context=context)
        minimum = u["amount"] if u["policy"] == "hard" else (floor or {}).get(uid, 0.0)
        checks.bound(
            f"{path}.minimum_coverage.{uid}", covered[uid], minimum, lower=True, context=context
        )
    gaps = {uid: max(0, u["amount"] - covered[uid]) for uid, u in uses.items()}
    stages = {
        str(tier): math.fsum(
            gaps[u["id"]] * u["shortfall_penalty_bps"]
            for u in uses.values()
            if u["policy"] == "soft" and u["priority_tier"] == tier
        )
        for tier in sorted({u["priority_tier"] for u in uses.values() if u["policy"] == "soft"})
    }
    cost = math.fsum(funding)
    penalty = math.fsum(
        gaps[u["id"]] * u["shortfall_penalty_bps"] / 10000
        for u in uses.values()
        if u["policy"] == "soft"
    )
    total_coverage = math.fsum(covered.values())
    entities = {}
    for entity in sorted({r["legal_entity"] for r in [*sources.values(), *uses.values()]}):
        sids = {sid for sid, s in sources.items() if s["legal_entity"] == entity}
        uids = {uid for uid, u in uses.items() if u["legal_entity"] == entity}
        capacity = math.fsum(sources[sid]["amount"] for sid in sids)
        draw = math.fsum(used[sid] for sid in sids)
        own_coverage = math.fsum(covered[uid] for uid in uids)
        own_demand = math.fsum(uses[uid]["amount"] for uid in uids)
        entities[entity] = dict(
            nominal_capacity=capacity,
            demand=own_demand,
            source_draw=draw,
            coverage=own_coverage,
            shortfall=max(0, own_demand - own_coverage),
            idle_nominal=max(0, capacity - draw),
            inbound_coverage=math.fsum(
                f["nominal"] * (100 - sources[f["source_id"]]["haircut_pct"]) / 100
                for f in flows
                if f.get("source_id") in sources
                and f.get("use_id") in uids
                and f["source_id"] not in sids
            ),
            outbound_nominal=math.fsum(
                f["nominal"]
                for f in flows
                if f.get("source_id") in sids
                and f.get("use_id") in uses
                and f["use_id"] not in uids
            ),
        )
    return dict(
        status="optimal",
        used=used,
        covered=covered,
        gaps=gaps,
        stages=stages,
        entities=entities,
        nominal=math.fsum(used.values()),
        coverage=total_coverage,
        demand=math.fsum(u["amount"] for u in uses.values()),
        shortfall=math.fsum(gaps.values()),
        funding_cost_annual=cost,
        shortfall_penalty_annual=penalty,
        objective_annual=cost + penalty,
        internalization_rate=(
            math.fsum(internal) / total_coverage
            if total_coverage > 0 and math.fsum(unclassified) == 0
            else None
        ),
        unclassified_coverage=math.fsum(unclassified),
    )


def stage_checks(book, stages, metrics, checks, path, *, context="legacy"):
    tiers = sorted(int(t) for t in metrics["stages"])
    checks.equal(path + ".tier_ids", [row["tier"] for row in stages], tiers)
    for row in stages:
        if str(row["tier"]) in metrics["stages"]:
            checks.equal(
                f"{path}.tier.{row['tier']}",
                row["weighted_shortfall"],
                metrics["stages"][str(row["tier"])],
                context=context,
                unit="weighted_native_amount_bps",
            )


def production_summaries(book, result, metrics, checks, path):
    keys = [
        "nominal",
        "coverage",
        "demand",
        "shortfall",
        "funding_cost_annual",
        "shortfall_penalty_annual",
        "objective_annual",
        "internalization_rate",
        "unclassified_coverage",
    ]
    for key in keys:
        checks.equal(
            path + ".totals." + key,
            result["totals"].get(key),
            metrics[key],
            unit=(
                "annual_cost"
                if key.endswith("annual")
                else "dimensionless" if key == "internalization_rate" else "native_amount"
            ),
        )
    checks.equal(
        path + ".source_ids",
        [r["source_id"] for r in result["sources"]],
        sorted(s["id"] for s in book["sources"]),
    )
    for row in result["sources"]:
        source = next(s for s in book["sources"] if s["id"] == row["source_id"])
        for field, expected in dict(
            used=metrics["used"][source["id"]],
            idle=source["amount"] - metrics["used"][source["id"]],
            capacity=source["amount"],
        ).items():
            checks.equal(f"{path}.sources.{source['id']}.{field}", row[field], expected)
    checks.equal(
        path + ".use_ids",
        [r["use_id"] for r in result["uses"]],
        sorted(u["id"] for u in book["uses"]),
    )
    for row in result["uses"]:
        uid = row["use_id"]
        for field, expected in dict(
            coverage=metrics["covered"][uid],
            shortfall=metrics["gaps"][uid],
            demand=next(u["amount"] for u in book["uses"] if u["id"] == uid),
        ).items():
            checks.equal(f"{path}.uses.{uid}.{field}", row[field], expected)
    stage_checks(book, result["stages"], metrics, checks, path + ".reported_stages")


def entity_checks(book, rows, metrics, checks, path):
    entities = sorted({r["legal_entity"] for r in [*book["sources"], *book["uses"]]})
    checks.equal(path + ".entity_ids", [r["legal_entity"] for r in rows], entities)
    declarations = {(r["source_id"], r["use_id"]): r["status"] for r in book["compatibility"]}
    for row in rows:
        entity = row["legal_entity"]
        if entity not in entities:
            continue
        checks.equal(path + ".currency", row["currency"], book["sources"][0]["currency"])
        for key, expected in (
            metrics.get("entities", {}).get(entity, {}) if metrics["status"] == "optimal" else {}
        ).items():
            checks.equal(f"{path}.{entity}.{key}", row[key], expected)
        if metrics["status"] != "optimal":
            for key, population in (("nominal_capacity", "sources"), ("demand", "uses")):
                checks.equal(
                    f"{path}.{entity}.{key}",
                    row[key],
                    math.fsum(r["amount"] for r in book[population] if r["legal_entity"] == entity),
                )
            for key in [
                "source_draw",
                "coverage",
                "shortfall",
                "idle_nominal",
                "inbound_coverage",
                "outbound_nominal",
            ]:
                checks.equal(f"{path}.{entity}.{key}", row[key], None)
        denied = []
        for s in sorted(book["sources"], key=lambda x: x["id"]):
            for u in sorted(book["uses"], key=lambda x: x["id"]):
                if s["legal_entity"] != entity or u["legal_entity"] == entity:
                    continue
                status = declarations.get((s["id"], u["id"]))
                reason = (
                    "CURRENCY_MISMATCH"
                    if s["currency"] != u["currency"]
                    else (
                        "EXPLICIT_DENY"
                        if status == "denied"
                        else "UNSPECIFIED" if status != "allowed" else None
                    )
                )
                if reason:
                    denied.append(
                        dict(source_id=s["id"], use_id=u["id"], allowed=False, reason=reason)
                    )
        checks.equal(f"{path}.{entity}.denied_lanes", row["denied_cross_entity_lanes"], denied)
