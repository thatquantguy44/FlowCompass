import { configurationHash, type SolveRequest } from "./sourcesUsesContract";
import { addDecimal,compareDecimal,decimal,decimalNumber } from "./sourcesUsesDecimal";
import { verifiedPlanHash } from "./sourcesUsesPlanHash";
import { verifySolveResponse } from "./sourcesUsesSolver";

type Solver=(request:SolveRequest)=>Promise<unknown>;
const key=(source:string,use:string)=>JSON.stringify([source,use]);
/** Compare the exact base to a fresh, independently verified one-source capacity what-if. */
export async function runCapacityExplanation(request:SolveRequest,baseInput:unknown,sourceId:string,change:number,solve:Solver) {
  const base=await verifySolveResponse(request,baseInput);
  if(!base.verified||base.status!=="optimal"||!base.totals||await configurationHash(request.configuration)!==request.configuration_hash)throw new Error("A matching verified base allocation is required.");
  const configuration=structuredClone(request.configuration),source=configuration.sources.find(row=>row.id===sourceId);
  if(!source||!Number.isFinite(change)||change===0)throw new Error("Select a source and a nonzero capacity change.");
  const sum=addDecimal(decimal(source.amount),decimal(change)),after=decimalNumber(sum);
  if(!Number.isFinite(after)||after<0||after>1e12||compareDecimal(decimal(after),sum)!==0||after===source.amount)throw new Error("The capacity change is outside supported exact numeric bounds.");
  const before=source.amount;source.amount=after;
  const variantRequest={...request,configuration,configuration_hash:await configurationHash(configuration)};
  const variant=await verifySolveResponse(variantRequest,await solve(variantRequest));
  if(!variant.verified||variant.status!=="optimal"||!variant.totals)throw new Error("The changed book has no verified allocation; no comparison is available.");
  const beforeFlows=new Map(base.flows.map(row=>[key(row.source_id,row.use_id),row.nominal])),afterFlows=new Map(variant.flows.map(row=>[key(row.source_id,row.use_id),row.nominal]));
  const flows=[...new Set([...beforeFlows.keys(),...afterFlows.keys()])].map(k=>{const [source_id,use_id]=JSON.parse(k) as [string,string],a=beforeFlows.get(k)??0,b=afterFlows.get(k)??0;return {source_id,use_id,before:a,after:b,change:b-a};}).sort((a,b)=>a.source_id<b.source_id?-1:a.source_id>b.source_id?1:a.use_id<b.use_id?-1:a.use_id>b.use_id?1:0);
  return {source_id:sourceId,original_capacity:before,changed_capacity:after,base_request_hash:base.request_hash,variant_request_hash:variant.request_hash,base_plan_hash:await verifiedPlanHash(base),variant_plan_hash:await verifiedPlanHash(variant),source_mode:base.source_mode,base_coverage:base.totals.coverage,variant_coverage:variant.totals.coverage,coverage_change:variant.totals.coverage-base.totals.coverage,base_shortfall:base.totals.shortfall,variant_shortfall:variant.totals.shortfall,shortfall_change:variant.totals.shortfall-base.totals.shortfall,base_funding_cost_annual:base.totals.funding_cost_annual,variant_funding_cost_annual:variant.totals.funding_cost_annual,funding_cost_change_annual:variant.totals.funding_cost_annual-base.totals.funding_cost_annual,base_objective_annual:base.totals.objective_annual,variant_objective_annual:variant.totals.objective_annual,base_stages:base.stages,variant_stages:variant.stages,flows,base_request:request,base_result:base,variant_request:variantRequest,variant_result:variant};
}
