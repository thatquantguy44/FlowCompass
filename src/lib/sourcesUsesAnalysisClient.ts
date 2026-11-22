import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import type { LaneSolveRequest } from "./sourcesUsesLaneCost";
import type { SolveRequest } from "./sourcesUsesContract";
import { workspaceRequest } from "./sourcesUsesClient";
import { assertAnalysisContext,verifyAnalysisResponse,type AnalysisContext,type AnalysisRequest } from "./sourcesUsesAnalysis";

/** Creates explicit unknown metadata for a requested template, never observed timestamps. */
export function evidenceTemplate(request:SolveRequest|LaneSolveRequest,asOf:string):AnalysisContext {
  return {schema_version:"sxu-context/1",configuration_hash:request.configuration_hash,as_of:asOf,horizon_days:1,
    sources:request.configuration.sources.map(s=>({source_id:s.id,capacity:null,rate:null,maturity_date:null,counterparty:null})),
    uses:request.configuration.uses.map(u=>({use_id:u.id,obligation:null})),compatibility:request.configuration.compatibility.map(r=>({source_id:r.source_id,use_id:r.use_id,evidence:null})),baseline:null};
}
/** An opt-in, wholly fictional example. It must never decorate a user book. */
export function syntheticEvidenceTemplate(request:SolveRequest,asOf:string):AnalysisContext {
  if ([...request.configuration.sources, ...request.configuration.uses, ...request.configuration.compatibility].some(row => row.provenance !== "sim")) throw new Error("Fictional evidence requires an entirely SIM book.");
  const instant = new Date(asOf);
  if (!Number.isFinite(instant.getTime()) || instant.toISOString() !== asOf) throw new Error("Fictional evidence requires a UTC ISO timestamp.");
  const context = evidenceTemplate(request, asOf);
  const evidence = () => ({ origin:"Fictional SIM example", effective_at:asOf, captured_at:asOf, expires_at:new Date(instant.getTime()+31*86400000).toISOString(), reconciliation:"RECONCILED" as const, provenance:"sim" as const });
  return {...context,
    sources:context.sources.map((source,index)=>({...source,capacity:evidence(),rate:evidence(),maturity_date:new Date(instant.getTime()+[1,7,30][index%3]*86400000).toISOString().slice(0,10),counterparty:`Fictional counterparty ${index+1}`})),
    uses:context.uses.map(use=>({...use,obligation:evidence()})),
    compatibility:context.compatibility.map(rule=>({...rule,evidence:evidence()})),
  };
}
export async function workspaceAnalysisRequest(configuration:SourcesUsesConfiguration,text:string,allowSim:boolean) {
  const request=await workspaceRequest(configuration,allowSim),context:unknown=JSON.parse(text);
  assertAnalysisContext(request,context);
  if(!allowSim && [...context.sources.flatMap(s=>[s.capacity,s.rate]),...context.uses.map(u=>u.obligation),...context.compatibility.map(r=>r.evidence)].some(e=>e?.provenance==="sim"))throw new Error("This evidence includes SIM records. Turn SIM on to analyze it.");
  const payload:AnalysisRequest={api_schema_version:"sxu-analysis/1",solve_request:request,context};
  return payload;
}
export async function analyzeWorkspace(configuration:SourcesUsesConfiguration,text:string,signal:AbortSignal,allowSim:boolean) {
  const payload=await workspaceAnalysisRequest(configuration,text,allowSim);
  const response=await fetch("/api/sources-uses/analyze",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal});
  if(!response.ok)throw new Error(`Evidence analysis is unavailable or rejected (${response.status}). No comparison is displayed.`);
  const result=await verifyAnalysisResponse(payload,await response.json());
  return {request:payload,result};
}
