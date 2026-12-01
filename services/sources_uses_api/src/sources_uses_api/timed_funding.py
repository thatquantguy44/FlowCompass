"""Arrival/deadline-constrained funding, without recycling or cash reuse."""
from datetime import timedelta

from sources_uses_api.analysis_contracts import instant
from sources_uses_api.compatibility import effective_matrix
from sources_uses_api.contracts import SolveRequest, configuration_hash


def timing_request(request, timing):
    as_of = instant(timing.as_of)
    arrivals, deadlines, blocked = {}, {}, {}

    def check_evidence(e):
        if e.reconciliation != "RECONCILED" or not e.origin or e.effective_at is None or e.captured_at is None or e.expires_at is None:
            raise ValueError("Timing requires explicit reconciled evidence and clocks.")
        if not instant(e.effective_at) <= as_of or not instant(e.captured_at) <= as_of < instant(e.expires_at):
            raise ValueError("Timing evidence is future, expired or incomplete.")
        if instant(e.effective_at) > instant(e.captured_at):
            raise ValueError("Timing evidence effective time follows capture.")

    for row in timing.sources:
        check_evidence(row.evidence)
        instruction, available, cutoff = map(instant, (row.instruction_at, row.available_at, row.cutoff_at))
        if available < instruction + timedelta(minutes=row.time_to_cash_minutes):
            raise ValueError("Source availability contradicts time to cash.")
        arrivals[row.source_id] = max(as_of, available)
        if row.calendar == "CLOSED":
            blocked[row.source_id] = "CALENDAR_CLOSED"
        elif instruction > cutoff:
            blocked[row.source_id] = "CUTOFF_MISSED"
    for row in timing.uses:
        check_evidence(row.evidence)
        deadlines[row.use_id] = instant(row.deadline_at)
        if deadlines[row.use_id] < as_of:
            raise ValueError("Deadline precedes decision as-of.")
    if not any(u.amount > 0 for u in request.configuration.uses):
        raise ValueError("Timing needs a positive obligation.")
    config = request.configuration.model_copy(deep=True)
    excluded = []
    rules = {(r.source_id, r.use_id): r for r in config.compatibility}
    for pair in effective_matrix(config):
        sid, uid = pair["source_id"], pair["use_id"]
        if pair["allowed"]:
            reason = blocked.get(sid) or ("ARRIVES_AFTER_DEADLINE" if arrivals[sid] > deadlines[uid] else None)
            if reason:
                rules[(sid, uid)].status = "denied"
                excluded.append(dict(source_id=sid, use_id=uid, reason=reason))
    return SolveRequest(api_schema_version="1.0.0", currency=request.currency, configuration=config, configuration_hash=configuration_hash(config)), excluded
