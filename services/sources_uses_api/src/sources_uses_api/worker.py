"""Single bounded local worker; stdout contains only the result envelope."""

import json
import sys

from pydantic import ValidationError

from sources_uses_api.contracts import LaneSolveRequest, SolveRequest
from sources_uses_api.optimizer import solve_request


def execute(action, payload):
    if action == "decision":
        from sources_uses_api.decision import decision_request
        from sources_uses_api.decision_contracts import DecisionRequest

        return decision_request(DecisionRequest.model_validate(payload))
    if action == "solve":
        return solve_request(SolveRequest.model_validate(payload))
    if action == "solve_v2":
        return solve_request(LaneSolveRequest.model_validate(payload))
    if action == "analyze_v2":
        from sources_uses_api.analysis import analyze_request
        from sources_uses_api.analysis_contracts import LaneAnalysisRequest

        return analyze_request(LaneAnalysisRequest.model_validate(payload))
    if action == "analyze":
        from sources_uses_api.analysis import AnalysisRequest, analyze_request

        return analyze_request(AnalysisRequest.model_validate(payload))
    if action == "resilience_v2":
        from sources_uses_api.resilience import LaneResilienceRequest, resilience_request

        return resilience_request(LaneResilienceRequest.model_validate(payload))
    if action == "resilience":
        from sources_uses_api.resilience import ResilienceRequest, resilience_request

        return resilience_request(ResilienceRequest.model_validate(payload))
    raise ValueError("Unsupported operation.")


if __name__ == "__main__":
    try:
        raw = sys.stdin.buffer.read(1048577)
        if len(raw) > 1048576:
            raise ValueError("Worker envelope exceeds its size limit.")
        message = json.loads(raw)
        result = {"ok": True, "result": execute(message["action"], message["payload"])}
    except ValidationError:
        result = {"ok": False, "code": "REQUEST_CONTRACT_INVALID"}
    except ValueError as exc:
        code = (
            "NUMERICAL_RANGE_UNSUPPORTED"
            if type(exc) is ValueError and "range" in str(exc)
            else "MIP_REQUIRED"
            if type(exc) is ValueError and "MIP" in str(exc)
            else "MODEL_INPUT_INVALID"
        )
        result = {
            "ok": False,
            "code": code,
            "message": str(exc) if type(exc) is ValueError else "Invalid model request.",
        }
    except Exception:
        result = {
            "ok": False,
            "code": "SOLVE_FAILED",
            "message": "The solve could not be completed.",
        }
    print(json.dumps(result, allow_nan=False))
