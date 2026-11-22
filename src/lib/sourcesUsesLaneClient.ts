import {assertAnalysisContext,verifyLaneAnalysisResponse} from "./sourcesUsesAnalysis";
import { parseUniqueJson, validateConfiguration, type SourcesUsesConfiguration } from "@/data/sourcesUses";
import { toConfigurationContent } from "./sourcesUsesContract";
import { laneConfigurationHash, verifyLaneSolveResponse, type LaneSolveRequest } from "./sourcesUsesLaneCost";

export async function laneWorkspaceRequest(configuration:SourcesUsesConfiguration,allowSim:boolean):Promise<LaneSolveRequest> {
  const issues=validateConfiguration(configuration);
  if(issues.length)throw new Error(issues[0].message);
  if(configuration.schemaVersion!==2 || !configuration.laneCosts)throw new Error("This solver requires a version 2 lane-cost book.");
  const records=[...configuration.sources,...configuration.uses];
  if(!configuration.sources.length||!configuration.uses.length)throw new Error("Add at least one source and one use.");
  const currencies=new Set(records.map(r=>r.currency));
  if(currencies.size!==1)throw new Error("A solve requires exactly one currency. No FX conversion is applied.");
  if(!allowSim && [...records,...configuration.compatibility,...configuration.laneCosts].some(r=>r.provenance==="sim"))throw new Error("This book contains SIM records. Turn SIM on to solve it.");
  if(records.some(r=>(r.minimum??0)>0||(r.lotSize??0)>0))throw new Error("Positive minimum tickets and lot sizes require the later MIP capability.");
  const content=toConfigurationContent(configuration),lane_costs=configuration.laneCosts.map(row=>({source_id:row.sourceId,use_id:row.useId,cost_bps:row.costBps,provenance:row.provenance}));
  return {api_schema_version:"2.0.0",currency:records[0].currency,configuration:content,lane_costs,configuration_hash:await laneConfigurationHash(content,lane_costs)};
}
export async function solveLaneWorkspace(configuration:SourcesUsesConfiguration,signal:AbortSignal,allowSim:boolean) {
  const request=await laneWorkspaceRequest(configuration,allowSim);
  const response=await fetch("/api/sources-uses/solve-v2",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(request),signal});
  if(!response.ok){
    const error=await response.json().catch(()=>null) as {code?:string}|null;
    if(error?.code==="NUMERICAL_RANGE_UNSUPPORTED")throw new Error("This book exceeds the LP numerical limits. Review amount, coefficient and haircut ranges.");
    throw new Error(response.status===503?"The v2 SXU service is unavailable or not explicitly enabled. Set SXU_V2_MODEL_BINDING=local-sxu-lp-v2 and restart the local service.":`The SXU service rejected this request (${response.status}).`);
  }
  return {request,result:await verifyLaneSolveResponse(request,await response.json())};
}

export async function laneWorkspaceAnalysisRequest(configuration:SourcesUsesConfiguration,text:string,allowSim:boolean) {
  const solve_request=await laneWorkspaceRequest(configuration,allowSim),context=parseUniqueJson(text);
  assertAnalysisContext(solve_request,context);
  if(!allowSim && [...context.sources.flatMap(s=>[s.capacity,s.rate]),...context.uses.map(u=>u.obligation),...context.compatibility.map(r=>r.evidence)].some(e=>e?.provenance==="sim"))throw new Error("This evidence includes SIM records. Turn SIM on to analyze it.");
  return {api_schema_version:"sxu-analysis/2" as const,solve_request,context};
}
export async function analyzeLaneWorkspace(configuration:SourcesUsesConfiguration,text:string,signal:AbortSignal,allowSim:boolean) {
  const request=await laneWorkspaceAnalysisRequest(configuration,text,allowSim);
  const response=await fetch("/api/sources-uses/analyze-v2",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(request),signal});
  if(!response.ok)throw new Error(`Evidence analysis is unavailable or rejected (${response.status}). No comparison is displayed.`);
  return {request,result:await verifyLaneAnalysisResponse(request,await response.json())};
}
