"""Optional evidence/comparison envelope; legacy book/request v1 is unchanged."""

import re
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import Field, StringConstraints, model_validator

from sources_uses_api.contracts import (
    Currency,
    LaneSolveRequest,
    NonNegative,
    RecordId,
    SolveRequest,
    StrictModel,
)

Timestamp = Annotated[
    str,
    StringConstraints(
        pattern=r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$"
    ),
]
Day = Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}-\d{2}$")]
Hash = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{64}$")]


def instant(value):
    offset = re.search(r"([+-])(\d{2}):(\d{2})$", value)
    if offset and (int(offset[2]) > 23 or int(offset[3]) > 59):
        raise ValueError("Invalid timestamp offset.")
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        raise ValueError("Timestamp requires an offset.")
    return parsed


class Evidence(StrictModel):
    origin: Annotated[str, StringConstraints(min_length=1, max_length=256, pattern=r"\S")] | None
    effective_at: Timestamp | None
    captured_at: Timestamp | None
    expires_at: Timestamp | None
    reconciliation: Literal["RECONCILED", "UNRECONCILED", "CONFLICT", "MISSING"]
    provenance: Literal["user_input", "warehouse", "provider", "sim"]

    @model_validator(mode="after")
    def dates(self):
        for value in (self.effective_at, self.captured_at, self.expires_at):
            if value is not None:
                instant(value)
        return self


class SourceEvidence(StrictModel):
    source_id: RecordId
    capacity: Evidence | None
    rate: Evidence | None
    maturity_date: Day | None
    counterparty: Annotated[str, StringConstraints(min_length=1, max_length=256)] | None

    @model_validator(mode="after")
    def dates(self):
        if self.maturity_date is not None:
            date.fromisoformat(self.maturity_date)
        return self


class UseEvidence(StrictModel):
    use_id: RecordId
    obligation: Evidence | None


class RuleEvidence(StrictModel):
    source_id: RecordId
    use_id: RecordId
    evidence: Evidence | None


class BaselineFlow(StrictModel):
    source_id: RecordId
    use_id: RecordId
    nominal: NonNegative


class CurrentPlan(StrictModel):
    configuration_hash: Hash
    as_of: Timestamp
    currency: Currency
    flows: list[BaselineFlow]
    movement_cost_bps: Annotated[NonNegative, Field(le=1e7)] | None

    @model_validator(mode="after")
    def dates(self):
        instant(self.as_of)
        if len(self.flows) > 2500:
            raise ValueError("Too many baseline flows.")
        return self


class AnalysisContext(StrictModel):
    schema_version: Literal["sxu-context/1"]
    configuration_hash: Hash
    as_of: Timestamp
    horizon_days: int = Field(ge=1, le=3650)
    sources: list[SourceEvidence] = Field(max_length=50)
    uses: list[UseEvidence] = Field(max_length=50)
    compatibility: list[RuleEvidence] = Field(max_length=2500)
    baseline: CurrentPlan | None

    @model_validator(mode="after")
    def dates_and_unique(self):
        instant(self.as_of)
        groups = (
            [s.source_id for s in self.sources],
            [u.use_id for u in self.uses],
            [(r.source_id, r.use_id) for r in self.compatibility],
        )
        if any(len(values) != len(set(values)) for values in groups):
            raise ValueError("Duplicate evidence reference.")
        return self


class AnalysisRequest(StrictModel):
    api_schema_version: Literal["sxu-analysis/1"]
    solve_request: SolveRequest
    context: AnalysisContext

    @model_validator(mode="after")
    def bind(self):
        c = self.solve_request.configuration
        if self.context.configuration_hash != self.solve_request.configuration_hash:
            raise ValueError("Evidence is not bound to this book.")
        if any(s.source_id not in {s.id for s in c.sources} for s in self.context.sources) or any(
            u.use_id not in {u.id for u in c.uses} for u in self.context.uses
        ):
            raise ValueError("Unknown evidence record.")
        rules = {(r.source_id, r.use_id) for r in c.compatibility}
        if any((r.source_id, r.use_id) not in rules for r in self.context.compatibility):
            raise ValueError("Unknown evidence rule.")
        return self


class LaneAnalysisRequest(AnalysisRequest):
    """Explicit v2 analysis: the baseline identity includes every declared lane cost."""

    api_schema_version: Literal["sxu-analysis/2"]
    solve_request: LaneSolveRequest
