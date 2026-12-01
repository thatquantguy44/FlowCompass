"""Entity ledgers and explicitly declared, separate permission scenarios."""
import math

from sources_uses_api.compatibility import effective_matrix
from sources_uses_api.contracts import CompatibilityRule, SolveRequest, configuration_hash


def permission_request(request, changes):
    config = request.configuration.model_copy(deep=True)
    rules = {(r.source_id, r.use_id): r for r in config.compatibility}
    for change in changes:
        pair = change.source_id, change.use_id
        if pair not in rules:
            config.compatibility.append(CompatibilityRule(source_id=pair[0], use_id=pair[1], status=change.status, note="Declared permission what-if", provenance="user_input"))
        else:
            rules[pair].status = change.status
    return SolveRequest(api_schema_version="1.0.0", currency=request.currency, configuration=config, configuration_hash=configuration_hash(config))


def entity_report(request, result):
    c = request.configuration
    sources, uses = {s.id: s for s in c.sources}, {u.id: u for u in c.uses}
    entities = sorted({s.legal_entity for s in c.sources} | {u.legal_entity for u in c.uses})
    verified = result["status"] == "optimal" and result["verified"]
    pairs = effective_matrix(c)
    rows = []
    for entity in entities:
        owned = [s for s in c.sources if s.legal_entity == entity]
        obligations = [u for u in c.uses if u.legal_entity == entity]
        own_ids = {s.id for s in owned}
        use_ids = {u.id for u in obligations}
        source_draw = math.fsum(f["nominal"] for f in result["flows"] if f["source_id"] in own_ids) if verified else None
        coverage = math.fsum(f["coverage"] for f in result["flows"] if f["use_id"] in use_ids) if verified else None
        capacity, demand = math.fsum(s.amount for s in owned), math.fsum(u.amount for u in obligations)
        denied = [p for p in pairs if p["source_id"] in own_ids and uses[p["use_id"]].legal_entity != entity and not p["allowed"]]
        rows.append(dict(legal_entity=entity, currency=request.currency, nominal_capacity=capacity, demand=demand,
                         source_draw=source_draw, coverage=coverage, shortfall=max(0, demand-coverage) if verified else None,
                         idle_nominal=max(0, capacity-source_draw) if verified else None,
                         inbound_coverage=math.fsum(f["coverage"] for f in result["flows"] if f["use_id"] in use_ids and sources[f["source_id"]].legal_entity != entity) if verified else None,
                         outbound_nominal=math.fsum(f["nominal"] for f in result["flows"] if f["source_id"] in own_ids and uses[f["use_id"]].legal_entity != entity) if verified else None,
                         denied_cross_entity_lanes=denied))
    return dict(verified=verified, rows=rows, permission_authenticated=False)
