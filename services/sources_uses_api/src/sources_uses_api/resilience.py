"""Calendar-date maturity exposure and explicit, static non-roll what-ifs."""

import copy
from datetime import date, timedelta
from typing import Annotated, Literal

from pydantic import Field, FiniteFloat, field_validator, model_validator

from sources_uses_api.analysis import analysis_hash, analyze_request
from sources_uses_api.analysis_contracts import AnalysisRequest, LaneAnalysisRequest
from sources_uses_api.canonical import canonical_hash
from sources_uses_api.contracts import (
    LaneSolveRequest,
    RecordId,
    StrictModel,
    configuration_hash,
    lane_configuration_hash,
)
from sources_uses_api.optimizer import solve_request

BUCKETS = ("PAST_DUE", "TODAY", "NEXT_DAY", "DAYS_2_7", "DAYS_8_30", "AFTER_30_DAYS", "UNKNOWN")


class ResilienceRequest(StrictModel):
    api_schema_version: Literal["sxu-resilience/1"]
    analysis_request: AnalysisRequest
    horizon_days: Literal[1, 7, 30]
    retained_fraction: Annotated[FiniteFloat, Field(ge=0, le=1)]
    source_ids: list[RecordId] = Field(max_length=50)

    @field_validator("horizon_days", mode="before")
    @classmethod
    def numeric_horizon(cls, value):
        if isinstance(value, bool):
            raise ValueError("Horizon must be a number, not a boolean.")
        return value

    @model_validator(mode="after")
    def selected_sources(self):
        if len(self.source_ids) != len(set(self.source_ids)):
            raise ValueError("Duplicate scenario source.")
        known = {s.source_id: s for s in self.analysis_request.context.sources}
        if any(id not in known or known[id].maturity_date is None for id in self.source_ids):
            raise ValueError("Selected sources require explicit maturity dates.")
        try:
            date.fromisoformat(self.analysis_request.context.as_of[:10]) + timedelta(
                days=self.horizon_days
            )
        except OverflowError as exc:
            raise ValueError("Scenario date is out of range.") from exc
        return self


class LaneResilienceRequest(ResilienceRequest):
    """Separate rollover envelope bound to a lane-cost-aware analysis."""

    api_schema_version: Literal["sxu-resilience/2"]
    analysis_request: LaneAnalysisRequest


def resilience_hash(request):
    return canonical_hash(
        dict(
            api_schema_version=request.api_schema_version,
            analysis_hash=analysis_hash(request.analysis_request),
            horizon_days=request.horizon_days,
            retained_fraction=request.retained_fraction,
            source_ids=sorted(request.source_ids),
        )
    )


def bucket(delta):
    if delta is None:
        return "UNKNOWN"
    if delta < 0:
        return "PAST_DUE"
    if delta == 0:
        return "TODAY"
    if delta == 1:
        return "NEXT_DAY"
    if delta <= 7:
        return "DAYS_2_7"
    if delta <= 30:
        return "DAYS_8_30"
    return "AFTER_30_DAYS"


def scenario_request(payload):
    request = copy.deepcopy(payload.analysis_request.solve_request)
    metadata = {s.source_id: s for s in payload.analysis_request.context.sources}
    cutoff = date.fromisoformat(payload.analysis_request.context.as_of[:10]) + timedelta(
        days=payload.horizon_days
    )
    for source in request.configuration.sources:
        if (
            source.id in payload.source_ids
            and date.fromisoformat(metadata[source.id].maturity_date) <= cutoff
        ):
            source.amount *= payload.retained_fraction
    request.configuration_hash = (
        lane_configuration_hash(request.configuration, request.lane_costs)
        if isinstance(request, LaneSolveRequest)
        else configuration_hash(request.configuration)
    )
    return request


def resilience_report(payload, base, scenario):
    analysis = payload.analysis_request
    config = analysis.solve_request.configuration
    anchor = date.fromisoformat(analysis.context.as_of[:10])
    cutoff = anchor + timedelta(days=payload.horizon_days)
    metadata = {s.source_id: s for s in analysis.context.sources}
    proposed = (
        {s["source_id"]: s["used"] for s in base["solve"]["sources"]}
        if base["solve"]["verified"]
        else None
    )
    current = None
    if base["analysis"]["comparison"]["status"] == "COMPARABLE":
        current = {s.id: 0.0 for s in config.sources}
        for flow in analysis.context.baseline.flows:
            current[flow.source_id] += flow.nominal
    rows = []
    for source in sorted(config.sources, key=lambda s: s.id):
        m = metadata.get(source.id)
        maturity = m.maturity_date if m else None
        delta = (date.fromisoformat(maturity) - anchor).days if maturity is not None else None
        selected = source.id in payload.source_ids
        expires = delta <= payload.horizon_days if delta is not None else None
        after = source.amount * payload.retained_fraction if selected and expires else source.amount
        rows.append(
            dict(
                source_id=source.id,
                label=source.label,
                legal_entity=source.legal_entity,
                currency=source.currency,
                counterparty=m.counterparty if m else None,
                maturity_date=maturity,
                days_to_maturity=delta,
                bucket=bucket(delta),
                capacity=source.amount,
                proposed_draw=proposed[source.id] if proposed is not None else None,
                current_draw=current[source.id] if current is not None else None,
                selected=selected,
                expires_by_cutoff=expires,
                capacity_after_scenario=after,
            )
        )

    def aggregate(values):
        return dict(
            source_count=len(values),
            capacity=sum(r["capacity"] for r in values),
            proposed_draw=sum(r["proposed_draw"] for r in values) if proposed is not None else None,
            current_draw=sum(r["current_draw"] for r in values) if current is not None else None,
        )

    total = aggregate(rows)
    total.update(
        unknown_maturity_capacity=sum(r["capacity"] for r in rows if r["maturity_date"] is None),
        unknown_counterparty_capacity=sum(r["capacity"] for r in rows if r["counterparty"] is None),
        past_due_capacity=sum(r["capacity"] for r in rows if r["bucket"] == "PAST_DUE"),
    )
    groups = {}
    for row in rows:
        groups.setdefault((row["counterparty"], row["legal_entity"], row["currency"]), []).append(
            row
        )
    counterparties = [
        dict(counterparty=k[0], legal_entity=k[1], currency=k[2], **aggregate(values))
        for k, values in sorted(
            groups.items(),
            key=lambda item: (item[0][0] is not None, item[0][0] or "", item[0][1], item[0][2]),
        )
    ]
    stress = None
    if scenario is not None:
        changes = [
            dict(
                source_id=r["source_id"],
                original_capacity=r["capacity"],
                scenario_capacity=r["capacity_after_scenario"],
            )
            for r in rows
            if r["capacity"] != r["capacity_after_scenario"]
        ]
        stress = dict(
            mode="NON_ROLL_WHAT_IF",
            source_ids=sorted(payload.source_ids),
            retained_fraction=payload.retained_fraction,
            affected_sources=[r["source_id"] for r in changes],
            capacity_changes=changes,
            result=scenario,
            funding_cost_change_annual=scenario["totals"]["funding_cost_annual"]
            - base["solve"]["totals"]["funding_cost_annual"]
            if scenario["verified"] and base["solve"]["verified"]
            else None,
        )
    if stress is not None and isinstance(payload, LaneResilienceRequest):
        comparable = scenario["verified"] and base["solve"]["verified"]
        for field, name in (
            ("lane_cost_annual", "lane_cost_change_annual"),
            ("shortfall_penalty_annual", "shortfall_penalty_change_annual"),
            ("objective_annual", "objective_change_annual"),
        ):
            stress[name] = (
                scenario["totals"][field] - base["solve"]["totals"][field] if comparable else None
            )
    incomplete = (
        base["analysis"]["evidence_summary"] != "ALL_REPORTED_ORIGIN_UNVERIFIED"
        or any(
            total[k] > 0
            for k in (
                "unknown_maturity_capacity",
                "unknown_counterparty_capacity",
                "past_due_capacity",
            )
        )
        or not base["solve"]["verified"]
    )
    return dict(
        resilience_hash=resilience_hash(payload),
        as_of=analysis.context.as_of,
        cutoff_date=str(cutoff),
        horizon_days=payload.horizon_days,
        day_basis="CALENDAR_DATES_IN_ASOF_OFFSET",
        mode="DETERMINISTIC_WHAT_IF",
        qualification="INCOMPLETE" if incomplete else "DECLARED_INPUTS_ONLY",
        origin_authenticated=False,
        contains_sim=base["analysis"]["contains_sim"],
        totals=total,
        sources=rows,
        ladder=[
            dict(bucket=name, **aggregate([r for r in rows if r["bucket"] == name]))
            for name in BUCKETS
        ],
        counterparties=counterparties,
        scenario=stress,
        assumptions=[
            "UNSELECTED_SOURCES_HELD_CONSTANT",
            "RATES_HAIRCUTS_ELIGIBILITY_HELD_CONSTANT",
            "NO_BUSINESS_CALENDAR_OR_INTRADAY_CUTOFF_MODEL",
            "UNKNOWN_MATURITIES_AND_COUNTERPARTIES_NOT_INFERRED",
            "CAPACITY_IS_NOT_CURRENT_BORROWING",
            "NO_FUNDING_AVAILABILITY_FORECAST",
            *(["LANE_COSTS_HELD_CONSTANT"] if isinstance(payload, LaneResilienceRequest) else []),
        ],
    )


def resilience_request(payload: ResilienceRequest):
    base = analyze_request(payload.analysis_request)
    scenario = solve_request(scenario_request(payload)) if payload.source_ids else None
    return dict(base=base, resilience=resilience_report(payload, base, scenario))
