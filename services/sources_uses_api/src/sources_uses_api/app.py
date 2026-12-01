"""Authenticated request-only model service. No database or substituted book."""

import hmac
import json
import os

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import ValidationError
from starlette.concurrency import run_in_threadpool

from sources_uses_api.analysis_contracts import AnalysisRequest
from sources_uses_api.contracts import LaneSolveRequest, SolveRequest
from sources_uses_api.decision_contracts import DecisionRequest
from sources_uses_api.isolation import WorkerFailure, isolated_operation
from sources_uses_api.resilience import ResilienceRequest

app = FastAPI(title="SXU workspace solver", docs_url=None, redoc_url=None, openapi_url=None)


def configured():
    return (
        bool(os.getenv("SOURCES_USES_API_TOKEN"))
        and os.getenv("SXU_MODEL_BINDING") == "local-sxu-lp-v1"
        and (
            os.getenv("SXU_ENV", "local") != "production"
            or os.getenv("SXU_PRODUCTION_ENABLED") == "true"
        )
    )


@app.get("/health")
def health():
    versions = ["sxu-continuous-lp/1"] if configured() else []
    if configured() and os.getenv("SXU_V2_MODEL_BINDING") == "local-sxu-lp-v2":
        versions.append("sxu-continuous-lp/2")
    return {
        "ready": configured(),
        "model_version": "sxu-continuous-lp/1",
        "formulation": "LP",
        "supported_model_versions": versions,
    }


def reject_json_constant(_value):
    raise ValueError("Invalid JSON constant")


def reject_duplicate_keys(pairs):
    obj = {}
    for key, value in pairs:
        if key in obj:
            raise ValueError("Duplicate JSON object key")
        obj[key] = value
    return obj


@app.post("/v1/decision")
async def decision(request: Request):
    return await handle(request, "decision")


@app.post("/v1/solve")
async def solve(request: Request):
    return await handle(request, "solve")


@app.post("/v2/solve")
async def solve_v2(request: Request):
    return await handle(request, "solve_v2")


@app.post("/v2/analyze")
async def analyze_v2(request: Request):
    return await handle(request, "analyze_v2")


@app.post("/v1/analyze")
async def analyze(request: Request):
    return await handle(request, "analyze")


@app.post("/v2/resilience")
async def resilience_v2(request: Request):
    return await handle(request, "resilience_v2")


@app.post("/v1/resilience")
async def resilience(request: Request):
    return await handle(request, "resilience")


async def handle(request: Request, action: str):
    if not configured() or (
        action == "decision"
        and os.getenv("SXU_ENV", "local") == "production"
        and os.getenv("SXU_DECISION_ENABLED") != "true"
    ) or (
        action in ("solve_v2", "analyze_v2", "resilience_v2")
        and os.getenv("SXU_V2_MODEL_BINDING") != "local-sxu-lp-v2"
    ):
        return JSONResponse({"code": "MODEL_NOT_CONFIGURED"}, status_code=503)
    token = os.getenv("SOURCES_USES_API_TOKEN", "")
    if not hmac.compare_digest(request.headers.get("authorization", ""), f"Bearer {token}"):
        return JSONResponse({"code": "UNAUTHORIZED"}, status_code=401)
    raw = bytearray()
    async for chunk in request.stream():
        raw.extend(chunk)
        if len(raw) > 524288:
            return JSONResponse({"code": "REQUEST_TOO_LARGE"}, status_code=413)
    try:
        payload = json.loads(
            raw, object_pairs_hook=reject_duplicate_keys, parse_constant=reject_json_constant
        )
        if action not in ("solve_v2", "analyze_v2", "resilience_v2"):
            (
                {
                    "decision": DecisionRequest,
                    "solve": SolveRequest,
                    "solve_v2": LaneSolveRequest,
                    "analyze": AnalysisRequest,
                    "resilience": ResilienceRequest,
                }[action]
            ).model_validate(payload)
    except (ValueError, TypeError, ValidationError):
        return JSONResponse({"code": "REQUEST_CONTRACT_INVALID"}, status_code=422)
    try:
        result = await run_in_threadpool(isolated_operation, action, payload)
        return JSONResponse(result, headers={"Cache-Control": "no-store"})
    except WorkerFailure as exc:
        return JSONResponse({"code": exc.code}, status_code=exc.status)
