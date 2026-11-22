import Ajv from "ajv";
import schema from "../../contracts/sources_uses/resilience-request-v2.schema.json";
import {assertAnalysisContext,sameLaneReport,verifyLaneAnalysisResponse,type LaneAnalysisRequest} from "./sourcesUsesAnalysis";
import {addCalendarDays} from "./sourcesUsesDates";
import {assertLaneRequest,laneConfigurationHash,verifyLaneSolveResponse,type LaneSolveRequest,type LaneSolveResponse} from "./sourcesUsesLaneCost";
import {resilienceReport} from "./sourcesUsesResilience";

export interface LaneResilienceRequest {api_schema_version:"sxu-resilience/2";analysis_request:LaneAnalysisRequest;horizon_days:1|7|30;retained_fraction:number;source_ids:string[]}
const validate=new Ajv({strict:false}).compile<LaneResilienceRequest>(schema);
export async function assertLaneResilienceRequest(input:unknown):Promise<LaneResilienceRequest> {
  if(!validate(input)||!Number.isFinite(input.retained_fraction))throw new Error("Invalid lane-aware rollover request.");
  await assertLaneRequest(input.analysis_request.solve_request);
  assertAnalysisContext(input.analysis_request.solve_request,input.analysis_request.context);
  if(new Set(input.source_ids).size!==input.source_ids.length||input.source_ids.some(id=>!input.analysis_request.context.sources.some(s=>s.source_id===id&&s.maturity_date!==null)))throw new Error("Selected sources require unique, known maturity dates.");
  addCalendarDays(input.analysis_request.context.as_of.slice(0,10),input.horizon_days);
  return input;
}
export async function laneScenarioSolveRequest(payload:LaneResilienceRequest):Promise<LaneSolveRequest> {
  const request=structuredClone(payload.analysis_request.solve_request),context=payload.analysis_request.context;
  const cutoff=addCalendarDays(context.as_of.slice(0,10),payload.horizon_days);
  for(const source of request.configuration.sources){const m=context.sources.find(s=>s.source_id===source.id);if(payload.source_ids.includes(source.id)&&m?.maturity_date&&m.maturity_date<=cutoff)source.amount*=payload.retained_fraction;}
  request.configuration_hash=await laneConfigurationHash(request.configuration,request.lane_costs);
  return request;
}
type LaneBase=Awaited<ReturnType<typeof verifyLaneAnalysisResponse>>;
export async function laneResilienceReport(payload:LaneResilienceRequest,base:LaneBase,scenario:LaneSolveResponse|null) {
  // The ladder uses common record fields; cost/version verification happens before this adapter.
  const report=await resilienceReport(payload,base,scenario);
  const comparable=!!scenario?.verified&&base.solve.verified;
  const stress=report.scenario===null?null:{...report.scenario,result:scenario!,
    lane_cost_change_annual:comparable?scenario!.totals!.lane_cost_annual-base.solve.totals!.lane_cost_annual:null,
    shortfall_penalty_change_annual:comparable?scenario!.totals!.shortfall_penalty_annual-base.solve.totals!.shortfall_penalty_annual:null,
    objective_change_annual:comparable?scenario!.totals!.objective_annual-base.solve.totals!.objective_annual:null};
  return {...report,scenario:stress,assumptions:[...report.assumptions,"LANE_COSTS_HELD_CONSTANT"]};
}
export async function verifyLaneResilienceResponse(payload:LaneResilienceRequest,input:unknown) {
  await assertLaneResilienceRequest(payload);
  if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).sort().join(",")!=="base,resilience")throw new Error("Invalid rollover response.");
  const value=input as {base:unknown;resilience:{scenario:{result:unknown}|null}};
  const base=await verifyLaneAnalysisResponse(payload.analysis_request,value.base);
  if(!value.resilience||(value.resilience.scenario===null)!==(payload.source_ids.length===0))throw new Error("Rollover response omitted or invented a scenario.");
  const scenario=payload.source_ids.length?await verifyLaneSolveResponse(await laneScenarioSolveRequest(payload),value.resilience.scenario!.result):null;
  const resilience=await laneResilienceReport(payload,base,scenario);
  if(!sameLaneReport(value.resilience,resilience))throw new Error("Maturity or lane-aware non-roll results failed independent reconciliation.");
  return {base,resilience};
}
