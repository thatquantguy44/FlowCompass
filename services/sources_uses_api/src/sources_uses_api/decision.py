"""Funding-only decision orchestration with separate scenario identities."""
from sources_uses_api.canonical import canonical_hash
from sources_uses_api.contracts import configuration_hash
from sources_uses_api.entity_funding import entity_report, permission_request
from sources_uses_api.optimizer import solve_request
from sources_uses_api.problem import validate_model_input
from sources_uses_api.reserve_frontier import optimize_frontier
from sources_uses_api.timed_funding import timing_request


def decision_request(request):
    base_request = request.solve_request
    validate_model_input(base_request)
    if configuration_hash(base_request.configuration) != base_request.configuration_hash:
        raise ValueError("Configuration hash mismatch.")
    base = solve_request(base_request)
    output = dict(schema_version="sxu-decision-result/1", request_hash=canonical_hash(request.model_dump(mode="json")),
                  base=dict(request=base_request.model_dump(mode="json"), result=base, entities=entity_report(base_request, base)),
                  timed=None, permission=None, frontier=None, origin_authenticated=False)
    if request.timing:
        timed_request, excluded = timing_request(base_request, request.timing)
        timed = solve_request(timed_request)
        output["timed"] = dict(request=timed_request.model_dump(mode="json"), result=timed, excluded_lanes=excluded, entities=entity_report(timed_request, timed))
    if request.permission_changes:
        changed_request = permission_request(base_request, request.permission_changes)
        changed = solve_request(changed_request)
        output["permission"] = dict(request=changed_request.model_dump(mode="json"), result=changed, entities=entity_report(changed_request, changed), permission_authenticated=False)
    if request.frontier:
        output["frontier"] = optimize_frontier(base_request, request.frontier, base)
    return output
