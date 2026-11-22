import {assertLaneResilienceRequest,verifyLaneResilienceResponse,type LaneResilienceRequest} from "@/lib/sourcesUsesLaneResilience";
import { parseUniqueJson } from "@/data/sourcesUses";
import { assertLaneRequest, verifyLaneSolveResponse, type LaneSolveRequest } from "@/lib/sourcesUsesLaneCost";
import Ajv from "ajv";
import resilienceSchema from "../../../contracts/sources_uses/resilience-request.schema.json";
import { assertResilienceRequest, verifyResilienceResponse, type ResilienceRequest } from "@/lib/sourcesUsesResilience";
import analysisSchema from "../../../contracts/sources_uses/analysis-request.schema.json";
import { assertAnalysisContext, verifyAnalysisResponse, verifyLaneAnalysisResponse, type AnalysisRequest, type LaneAnalysisRequest } from "@/lib/sourcesUsesAnalysis";
import type { SolveResponse } from "@/lib/sourcesUsesSolver";
import schema from "../../../contracts/sources_uses/solve-request.schema.json";
import { configurationHash, type SolveRequest } from "@/lib/sourcesUsesContract";
import { verifySolveResponse } from "@/lib/sourcesUsesSolver";
import { json } from "./http";
import { recordRun } from "./runLog";

const validateResilience = new Ajv({strict:false}).compile<ResilienceRequest>(resilienceSchema);
const validateAnalysis = new Ajv({strict:false}).compile<AnalysisRequest>(analysisSchema);
const validate = new Ajv({ strict:false }).compile<SolveRequest>(schema);
const fail = (status:number,code:string) => json({code},{status,headers:{"cache-control":"no-store"}});

export async function proxySourcesUses(request: Request, action: "solve"|"analyze"|"resilience" = "solve") {
  const started = performance.now();
  const production = process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production";
  if (production && (process.env.SXU_PRODUCTION_ENABLED !== "true" || process.env.SXU_TRUSTED_ACCESS_BOUNDARY !== "true")) return fail(503,"SXU_PRODUCTION_DISABLED");
  const token = process.env.SOURCES_USES_API_TOKEN?.trim();
  if (!token) return fail(503,"SXU_TOKEN_MISSING");
  if (request.headers.has("origin") && request.headers.get("origin") !== new URL(request.url).origin) return fail(403,"CROSS_ORIGIN_DENIED");
  let url: URL;
  try { url = new URL(process.env.SOURCES_USES_API_URL || "http://127.0.0.1:8015"); if (!["https:","http:"].includes(url.protocol)) throw new Error(); }
  catch { return fail(503,"SXU_URL_INVALID"); }
  let input: SolveRequest|AnalysisRequest|ResilienceRequest;
  let solveInput: SolveRequest;
  try {
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength > 524288) return fail(413,"REQUEST_TOO_LARGE");
    const raw: unknown = parseUniqueJson(new TextDecoder().decode(bytes));
    if (action === "solve") {
      if (!validate(raw)) return fail(422,"REQUEST_CONTRACT_INVALID");
      input=raw; solveInput=raw;
    } else if (action === "resilience") {
      if(!validateResilience(raw))return fail(422,"REQUEST_CONTRACT_INVALID");
      assertResilienceRequest(raw);input=raw;solveInput=raw.analysis_request.solve_request;
    } else {
      if (!validateAnalysis(raw)) return fail(422,"REQUEST_CONTRACT_INVALID");
      assertAnalysisContext(raw.solve_request,raw.context);
      input=raw;solveInput=raw.solve_request;
    }
    if (await configurationHash(solveInput.configuration) !== solveInput.configuration_hash) return fail(422,"CONFIGURATION_HASH_MISMATCH");
  } catch { return fail(422,"REQUEST_CONTRACT_INVALID"); }
  try {
    const upstream = await fetch(new URL(`/v1/${action}`,url), {method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},body:JSON.stringify(input),signal:AbortSignal.any([request.signal,AbortSignal.timeout(25000)]),redirect:"error"});
    if (!upstream.ok) {
      const error=await upstream.json().catch(()=>null) as {code?:string}|null;
      const code=error?.code && ["NUMERICAL_RANGE_UNSUPPORTED","MIP_REQUIRED","MODEL_INPUT_INVALID","SERVICE_BUSY","SOLVE_TIMEOUT","MODEL_NOT_CONFIGURED"].includes(error.code) ? error.code : "SXU_SERVICE_REJECTED";
      return fail([401,413,422,429,503,504].includes(upstream.status) ? upstream.status : 502,code);
    }
    const text=await upstream.text();
    if (text.length>4_000_000) return fail(502,"INVALID_SERVICE_RESPONSE");
    let output:unknown,checked:SolveResponse,inputHash:string,containsSim=false,solverMs:number;
    try {
      if(action === "solve") {checked=await verifySolveResponse(solveInput,JSON.parse(text));output=checked;inputHash=checked.configuration_hash;solverMs=checked.solver.runtime_seconds*1000;}
      else if(action === "resilience") {const artifact=await verifyResilienceResponse(input as ResilienceRequest,JSON.parse(text));checked=artifact.resilience.scenario?.result??artifact.base.solve;output=artifact;inputHash=artifact.resilience.resilience_hash;containsSim=artifact.resilience.contains_sim;solverMs=(artifact.base.solve.solver.runtime_seconds+(artifact.resilience.scenario?.result.solver.runtime_seconds??0))*1000;}
      else {const artifact=await verifyAnalysisResponse(input as AnalysisRequest,JSON.parse(text));checked=artifact.solve;output=artifact;inputHash=artifact.analysis.analysis_hash;containsSim=artifact.analysis.contains_sim;solverMs=checked.solver.runtime_seconds*1000;}
    } catch { return fail(502,"UNVERIFIED_SERVICE_RESPONSE"); }
    recordRun({model:"SXU",kind:action==="resilience"?"stress":"run",recorded_at:new Date().toISOString(),http_status:200,run_id:action==="solve"?checked.request_hash:inputHash,status:checked.status,verified:checked.verified,solve_ms:solverMs,round_trip_ms:performance.now()-started,source:containsSim&&checked.source_mode==="USER_INPUT"?"MIXED":checked.source_mode,input_hash:inputHash,model_version:checked.model_version});
    return json(output,{headers:{"cache-control":"no-store"}});
  } catch { return fail(request.signal.aborted ? 499 : 503,"SXU_SERVICE_UNAVAILABLE"); }
}

/** Explicit v2 endpoint: never forwards a lane-cost book through a v1 consumer. */
export async function proxyLaneCosts(request: Request, action: "solve"|"analyze"|"resilience" = "solve") {
  const started=performance.now();
  const production=process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production";
  if (production && (process.env.SXU_PRODUCTION_ENABLED !== "true" || process.env.SXU_TRUSTED_ACCESS_BOUNDARY !== "true")) return fail(503,"SXU_PRODUCTION_DISABLED");
  const token=process.env.SOURCES_USES_API_TOKEN?.trim();
  if (!token) return fail(503,"SXU_TOKEN_MISSING");
  if (request.headers.has("origin") && request.headers.get("origin") !== new URL(request.url).origin) return fail(403,"CROSS_ORIGIN_DENIED");
  let url:URL;
  try {url=new URL(process.env.SOURCES_USES_API_URL || "http://127.0.0.1:8015");if(!["https:","http:"].includes(url.protocol))throw new Error();}
  catch{return fail(503,"SXU_URL_INVALID");}
  let input:LaneSolveRequest|LaneAnalysisRequest|LaneResilienceRequest;
  try {
    const bytes=await request.arrayBuffer();
    if(bytes.byteLength>524288)return fail(413,"REQUEST_TOO_LARGE");
    const raw=parseUniqueJson(new TextDecoder().decode(bytes));
    if(action === "resilience") {input=await assertLaneResilienceRequest(raw);}
    else if(action === "analyze") {
      if(!raw || typeof raw!=="object" || Array.isArray(raw) || Object.keys(raw).sort().join(",")!=="api_schema_version,context,solve_request")throw new Error();
      const analysis=raw as LaneAnalysisRequest;
      if(analysis.api_schema_version!=="sxu-analysis/2")throw new Error();
      await assertLaneRequest(analysis.solve_request);assertAnalysisContext(analysis.solve_request,analysis.context);input=analysis;
    } else {input=raw as LaneSolveRequest;await assertLaneRequest(input);}
  } catch{return fail(422,"REQUEST_CONTRACT_INVALID");}
  try {
    const upstream=await fetch(new URL(`/v2/${action}`,url),{method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},body:JSON.stringify(input),signal:AbortSignal.any([request.signal,AbortSignal.timeout(25000)]),redirect:"error"});
    if(!upstream.ok){
      const error=await upstream.json().catch(()=>null) as {code?:string}|null;
      const code=error?.code && ["NUMERICAL_RANGE_UNSUPPORTED","MIP_REQUIRED","MODEL_INPUT_INVALID","REQUEST_CONTRACT_INVALID","SERVICE_BUSY","SOLVE_TIMEOUT","MODEL_NOT_CONFIGURED"].includes(error.code)?error.code:"SXU_SERVICE_REJECTED";
      return fail([401,413,422,429,503,504].includes(upstream.status)?upstream.status:502,code);
    }
    const text=await upstream.text();if(text.length>4_000_000)return fail(502,"INVALID_SERVICE_RESPONSE");
    let checked,output:unknown, inputHash:string, containsSim=false, solverMs:number;
    try {
      if(action==="resilience") {const artifact=await verifyLaneResilienceResponse(input as LaneResilienceRequest,parseUniqueJson(text));checked=artifact.resilience.scenario?.result??artifact.base.solve;output=artifact;inputHash=artifact.resilience.resilience_hash;containsSim=artifact.resilience.contains_sim;solverMs=(artifact.base.solve.solver.runtime_seconds+(artifact.resilience.scenario?.result.solver.runtime_seconds??0))*1000;}
      else if(action==="analyze") {const artifact=await verifyLaneAnalysisResponse(input as LaneAnalysisRequest,parseUniqueJson(text));checked=artifact.solve;output=artifact;inputHash=artifact.analysis.analysis_hash;containsSim=artifact.analysis.contains_sim;solverMs=checked.solver.runtime_seconds*1000;}
      else {checked=await verifyLaneSolveResponse(input as LaneSolveRequest,parseUniqueJson(text));output=checked;inputHash=checked.configuration_hash;solverMs=checked.solver.runtime_seconds*1000;}
    } catch{return fail(502,"UNVERIFIED_SERVICE_RESPONSE");}
    recordRun({model:"SXU",kind:action==="resilience"?"stress":"run",recorded_at:new Date().toISOString(),http_status:200,run_id:action==="solve"?checked.request_hash:inputHash,status:checked.status,verified:checked.verified,solve_ms:solverMs,round_trip_ms:performance.now()-started,source:containsSim&&checked.source_mode==="USER_INPUT"?"MIXED":checked.source_mode,input_hash:inputHash,model_version:checked.model_version});
    return json(output,{headers:{"cache-control":"no-store"}});
  } catch{return fail(request.signal.aborted?499:503,"SXU_SERVICE_UNAVAILABLE");}
}
