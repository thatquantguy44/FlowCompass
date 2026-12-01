"""Separate, bounded funding decision contracts; legacy solve versions are unchanged."""
from typing import Annotated, Literal

from pydantic import Field, model_validator

from sources_uses_api.analysis_contracts import Evidence, Timestamp, instant
from sources_uses_api.contracts import NonNegative, RecordId, SolveRequest, StrictModel


class TimedSource(StrictModel):
    source_id: RecordId
    instruction_at: Timestamp
    available_at: Timestamp
    cutoff_at: Timestamp
    time_to_cash_minutes: int = Field(ge=0, le=10080)
    calendar: Literal["OPEN", "CLOSED"]
    evidence: Evidence


class TimedUse(StrictModel):
    use_id: RecordId
    deadline_at: Timestamp
    evidence: Evidence


class TimingConstraints(StrictModel):
    schema_version: Literal["sxu-timing-constraints/1"]
    as_of: Timestamp
    sources: list[TimedSource] = Field(min_length=1, max_length=50)
    uses: list[TimedUse] = Field(min_length=1, max_length=50)


class PermissionChange(StrictModel):
    source_id: RecordId
    use_id: RecordId
    status: Literal["allowed", "denied"]
    policy_ref: RecordId
    effective_at: Timestamp
    expires_at: Timestamp


class LossScenario(StrictModel):
    id: RecordId
    retained: dict[RecordId, Annotated[NonNegative, Field(le=1)]]


class ReserveFrontier(StrictModel):
    schema_version: Literal["sxu-reserve-frontier/1"]
    targets_pct: list[Annotated[NonNegative, Field(le=100)]] = Field(min_length=1, max_length=10)
    reservation_cost_bps: dict[RecordId, Annotated[NonNegative, Field(le=1e7)]]
    scenarios: list[LossScenario] = Field(min_length=1, max_length=8)


class DecisionRequest(StrictModel):
    schema_version: Literal["sxu-decision-lab/1"]
    solve_request: SolveRequest
    as_of: Timestamp
    timing: TimingConstraints | None
    permission_changes: list[PermissionChange] = Field(max_length=100)
    frontier: ReserveFrontier | None

    @model_validator(mode="after")
    def references(self):
        request = self.solve_request
        c = request.configuration
        as_of = instant(self.as_of)
        sources, uses = {s.id for s in c.sources}, {u.id for u in c.uses}
        if self.timing:
            if instant(self.timing.as_of) != as_of:
                raise ValueError("Timing as-of must match the decision as-of.")
            if {s.source_id for s in self.timing.sources} != sources or len(self.timing.sources) != len(sources):
                raise ValueError("Timing must reference each source exactly once.")
            if {u.use_id for u in self.timing.uses} != uses or len(self.timing.uses) != len(uses):
                raise ValueError("Timing must reference each use exactly once.")
        pairs = set()
        for row in self.permission_changes:
            pair = row.source_id, row.use_id
            if row.source_id not in sources or row.use_id not in uses or pair in pairs:
                raise ValueError("Permission change references must be known and unique.")
            pairs.add(pair)
            if not instant(row.effective_at) <= as_of < instant(row.expires_at):
                raise ValueError("Permission scenario is not in force at the decision as-of.")
        if self.frontier:
            f = self.frontier
            if any(0 < value < 1e-4 for value in f.targets_pct) or any(0 < value < 1e-6 for scenario in f.scenarios for value in scenario.retained.values()):
                raise ValueError("Frontier fractions exceed the supported numerical range.")
            if len(set(f.targets_pct)) != len(f.targets_pct) or f.targets_pct != sorted(f.targets_pct):
                raise ValueError("Frontier targets must be unique and increasing.")
            if set(f.reservation_cost_bps) != sources or any(set(s.retained) != sources for s in f.scenarios):
                raise ValueError("Frontier must declare every source rate and retained fraction.")
            if len({s.id for s in f.scenarios}) != len(f.scenarios):
                raise ValueError("Scenario IDs must be unique.")
            if not any(all(v == 1 for v in s.retained.values()) for s in f.scenarios):
                raise ValueError("Frontier requires an all-retained base scenario.")
        return self
