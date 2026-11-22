"""Dated evidence and comparable baseline economics; no inferred source authenticity."""

import copy

from sources_uses_api.analysis_contracts import AnalysisRequest, instant
from sources_uses_api.canonical import canonical_hash
from sources_uses_api.contracts import request_hash
from sources_uses_api.optimizer import solve_request
from sources_uses_api.verification import summarize, verify_result


def analysis_hash(request: AnalysisRequest):
    context = request.context.model_dump(mode="json")
    context["sources"].sort(key=lambda r: r["source_id"])
    context["uses"].sort(key=lambda r: r["use_id"])
    context["compatibility"].sort(key=lambda r: (r["source_id"], r["use_id"]))
    if context["baseline"]:
        context["baseline"]["flows"].sort(key=lambda r: (r["source_id"], r["use_id"]))
    return canonical_hash(
        dict(
            api_schema_version=request.api_schema_version,
            request_hash=request_hash(request.solve_request),
            context=context,
        )
    )


def evidence_status(evidence, as_of):
    if evidence is None:
        return "MISSING"
    if evidence.reconciliation == "CONFLICT" or (
        evidence.effective_at is not None
        and evidence.expires_at is not None
        and instant(evidence.expires_at) < instant(evidence.effective_at)
    ):
        return "CONFLICT"
    if evidence.provenance == "sim":
        return "SIM"
    if (
        evidence.origin is None
        or evidence.effective_at is None
        or evidence.captured_at is None
        or evidence.reconciliation == "MISSING"
    ):
        return "MISSING"
    if instant(evidence.effective_at) > as_of or instant(evidence.captured_at) > as_of:
        return "FUTURE"
    if evidence.expires_at is not None and instant(evidence.expires_at) <= as_of:
        return "EXPIRED"
    if evidence.reconciliation != "RECONCILED":
        return "UNRECONCILED"
    return "REPORTED"


def compare_plan(payload, solved):
    context = payload.context
    request = payload.solve_request
    baseline = context.baseline
    comparison = dict(
        status="NO_BASELINE",
        reason=None,
        baseline_cost_annual=None,
        proposed_cost_annual=solved["totals"]["objective_annual"] if solved["verified"] else None,
        modeled_savings_horizon=None,
        movement_nominal=None,
        movement_cost=None,
        net_savings_horizon=None,
        movements=[],
    )
    if baseline is None:
        return comparison
    reason = (
        "PROPOSED_PLAN_UNAVAILABLE"
        if not solved["verified"]
        else "BASELINE_CONFIGURATION_MISMATCH"
        if baseline.configuration_hash != request.configuration_hash
        else "BASELINE_CURRENCY_MISMATCH"
        if baseline.currency != request.currency
        else "BASELINE_ASOF_MISMATCH"
        if instant(baseline.as_of) != instant(context.as_of)
        else None
    )
    if reason:
        comparison.update(status="INVALID_BASELINE", reason=reason)
        return comparison
    try:
        sources = {s.id: s for s in request.configuration.sources}
        flows = [
            dict(
                source_id=f.source_id,
                use_id=f.use_id,
                nominal=f.nominal,
                coverage=f.nominal * (1 - sources[f.source_id].haircut_pct / 100),
            )
            for f in baseline.flows
        ]
        used, covered, gaps, totals = summarize(request, flows)
        candidate = copy.deepcopy(solved)
        candidate.update(
            flows=flows,
            totals=totals,
            sources=[
                dict(
                    row, used=used[row["source_id"]], idle=row["capacity"] - used[row["source_id"]]
                )
                for row in solved["sources"]
            ],
            uses=[
                dict(row, coverage=covered[row["use_id"]], shortfall=gaps[row["use_id"]])
                for row in solved["uses"]
            ],
        )
        if not verify_result(request, candidate):
            raise ValueError("Baseline violates constraints or fixed priorities.")
    except (KeyError, ValueError, TypeError):
        comparison.update(status="INVALID_BASELINE", reason="BASELINE_CONSTRAINT_VIOLATION")
        return comparison
    previous = {(f.source_id, f.use_id): f.nominal for f in baseline.flows}
    proposed = {(f["source_id"], f["use_id"]): f["nominal"] for f in solved["flows"]}
    movements = [
        dict(
            source_id=s,
            use_id=u,
            current_nominal=previous.get((s, u), 0.0),
            proposed_nominal=proposed.get((s, u), 0.0),
            delta_nominal=proposed.get((s, u), 0.0) - previous.get((s, u), 0.0),
        )
        for s, u in sorted(previous.keys() | proposed.keys())
    ]
    movement_nominal = sum(abs(row["delta_nominal"]) for row in movements)
    modeled = (
        (totals["objective_annual"] - solved["totals"]["objective_annual"])
        * context.horizon_days
        / 365
    )
    movement_cost = (
        movement_nominal * baseline.movement_cost_bps / 10000
        if baseline.movement_cost_bps is not None
        else None
    )
    comparison.update(
        status="COMPARABLE",
        baseline_cost_annual=totals["objective_annual"],
        modeled_savings_horizon=modeled,
        movement_nominal=movement_nominal,
        movement_cost=movement_cost,
        net_savings_horizon=modeled - movement_cost if movement_cost is not None else None,
        movements=movements,
    )
    return comparison


def analysis_report(payload, solved):
    c = payload.solve_request.configuration
    context = payload.context
    as_of = instant(context.as_of)
    sources = {s.source_id: s for s in context.sources}
    uses = {u.use_id: u for u in context.uses}
    rules = {(r.source_id, r.use_id): r for r in context.compatibility}
    rows = []

    def add(kind, source_id, use_id, evidence):
        rows.append(
            dict(
                kind=kind,
                source_id=source_id,
                use_id=use_id,
                status=evidence_status(evidence, as_of),
                evidence=evidence.model_dump(mode="json") if evidence else None,
            )
        )

    for s in sorted(c.sources, key=lambda s: s.id):
        metadata = sources.get(s.id)
        add("source_capacity", s.id, None, metadata.capacity if metadata else None)
        add("source_rate", s.id, None, metadata.rate if metadata else None)
    for u in sorted(c.uses, key=lambda u: u.id):
        add("use_obligation", None, u.id, uses[u.id].obligation if u.id in uses else None)
    for r in sorted(c.compatibility, key=lambda r: (r.source_id, r.use_id)):
        metadata = rules.get((r.source_id, r.use_id))
        add("compatibility", r.source_id, r.use_id, metadata.evidence if metadata else None)
    return dict(
        analysis_hash=analysis_hash(payload),
        configuration_hash=payload.solve_request.configuration_hash,
        request_hash=request_hash(payload.solve_request),
        as_of=context.as_of,
        horizon_days=context.horizon_days,
        origin_authenticated=False,
        contains_sim=solved["source_mode"] in ("SIM", "MIXED")
        or any(row["evidence"] and row["evidence"]["provenance"] == "sim" for row in rows),
        evidence_summary="ALL_REPORTED_ORIGIN_UNVERIFIED"
        if rows and all(row["status"] == "REPORTED" for row in rows)
        else "INCOMPLETE_OR_CONFLICTING",
        evidence=rows,
        comparison=compare_plan(payload, solved),
    )


def analyze_request(payload: AnalysisRequest):
    solved = solve_request(payload.solve_request)
    return dict(solve=solved, analysis=analysis_report(payload, solved))
