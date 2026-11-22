import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { workspaceAnalysisRequest } from "./sourcesUsesAnalysisClient";
import { assertResilienceRequest,verifyResilienceResponse,type ResilienceRequest } from "./sourcesUsesResilience";
export async function runWorkspaceResilience(configuration:SourcesUsesConfiguration,text:string,options:{horizon_days:1|7|30;retained_fraction:number;source_ids:string[]},signal:AbortSignal,allowSim:boolean) {
  const analysis_request=await workspaceAnalysisRequest(configuration,text,allowSim);
  const request:ResilienceRequest={api_schema_version:"sxu-resilience/1",analysis_request,...options};assertResilienceRequest(request);
  const response=await fetch("/api/sources-uses/resilience",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(request),signal});
  if(!response.ok){const body=await response.json().catch(()=>null) as {code?:string}|null;throw new Error(body?.code==="NUMERICAL_RANGE_UNSUPPORTED"?"This retention creates a scenario outside the LP numerical limits. Choose a supported retention or review the book amounts.":`Rollover analysis is unavailable or rejected (${response.status}). No substitute scenario is displayed.`);}
  return {request,result:await verifyResilienceResponse(request,await response.json())};
}

/** The v2 path always retains and verifies the book's declared lane costs. */
export async function runLaneWorkspaceResilience(configuration:SourcesUsesConfiguration,text:string,options:{horizon_days:1|7|30;retained_fraction:number;source_ids:string[]},signal:AbortSignal,allowSim:boolean) {
  const {laneWorkspaceAnalysisRequest}=await import("./sourcesUsesLaneClient");
  const {assertLaneResilienceRequest,verifyLaneResilienceResponse}=await import("./sourcesUsesLaneResilience");
  const analysis_request=await laneWorkspaceAnalysisRequest(configuration,text,allowSim);
  const request={api_schema_version:"sxu-resilience/2" as const,analysis_request,...options};await assertLaneResilienceRequest(request);
  const response=await fetch("/api/sources-uses/resilience-v2",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(request),signal});
  if(!response.ok){const body=await response.json().catch(()=>null) as {code?:string}|null;throw new Error(body?.code==="NUMERICAL_RANGE_UNSUPPORTED"?"This retention creates a scenario outside the LP numerical limits. Choose a supported retention or review the book amounts.":`Rollover analysis is unavailable or rejected (${response.status}). No substitute scenario is displayed.`);}
  return {request,result:await verifyLaneResilienceResponse(request,await response.json())};
}
