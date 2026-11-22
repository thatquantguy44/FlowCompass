import {addDecimal,compareDecimal,decimal,decimalNumber} from "./sourcesUsesDecimal";
import {assertLaneRequest,laneConfigurationHash,verifyLaneSolveResponse,type LaneSolveRequest} from "./sourcesUsesLaneCost";
import {verifiedPlanHash} from "./sourcesUsesPlanHash";

type Change={kind:"capacity";source_id:string;change:number}|{kind:"lane_cost";source_id:string;use_id:string;change_bps:number};
type Solver=(request:LaneSolveRequest)=>Promise<unknown>;
const key=(source:string,use:string)=>JSON.stringify([source,use]);
function exactChange(before:number,change:number,max:number):number {
  if(!Number.isFinite(change)||change===0)throw new Error("Enter a finite nonzero change.");
  const sum=addDecimal(decimal(before),decimal(change)),after=decimalNumber(sum);
  if(!Number.isFinite(after)||after<0||after>max||compareDecimal(decimal(after),sum)!==0||after===before)throw new Error("The change is outside supported exact numeric bounds.");
  return after;
}
/** One declared input changes; both v2 allocations and all cost terms are independently verified. */
export async function runLaneExplanation(request:LaneSolveRequest,baseInput:unknown,change:Change,solve:Solver) {
  await assertLaneRequest(request);
  const base=await verifyLaneSolveResponse(request,baseInput);
  if(!base.verified||base.status!=="optimal"||!base.totals)throw new Error("A matching verified base allocation is required.");
  const variantRequest=structuredClone(request);
  let before:number,after:number;
  if(change.kind==="capacity"){
    const source=variantRequest.configuration.sources.find(row=>row.id===change.source_id);
    if(!source)throw new Error("Select an existing funding source.");
    before=source.amount;after=exactChange(before,change.change,1e12);source.amount=after;
  } else if(change.kind==="lane_cost") {
    const lane=variantRequest.lane_costs.find(row=>row.source_id===change.source_id&&row.use_id===change.use_id);
    if(!lane)throw new Error("Select a lane with a declared cost; an unreported cost is not zero.");
    before=lane.cost_bps;after=exactChange(before,change.change_bps,1e7);lane.cost_bps=after;
  } else throw new Error("Unsupported explanation input.");
  variantRequest.configuration_hash=await laneConfigurationHash(variantRequest.configuration,variantRequest.lane_costs);
  const variant=await verifyLaneSolveResponse(variantRequest,await solve(variantRequest));
  if(!variant.verified||variant.status!=="optimal"||!variant.totals)throw new Error("The changed book has no verified allocation; no comparison is available.");
  const beforeFlows=new Map(base.flows.map(row=>[key(row.source_id,row.use_id),row.nominal])),afterFlows=new Map(variant.flows.map(row=>[key(row.source_id,row.use_id),row.nominal]));
  const flows=[...new Set([...beforeFlows.keys(),...afterFlows.keys()])].map(k=>{const [source_id,use_id]=JSON.parse(k) as [string,string],a=beforeFlows.get(k)??0,b=afterFlows.get(k)??0;return {source_id,use_id,before:a,after:b,change:b-a};}).sort((a,b)=>a.source_id<b.source_id?-1:a.source_id>b.source_id?1:a.use_id<b.use_id?-1:a.use_id>b.use_id?1:0);
  return {change,before,after,base_request_hash:base.request_hash,variant_request_hash:variant.request_hash,base_plan_hash:await verifiedPlanHash(base),variant_plan_hash:await verifiedPlanHash(variant),source_mode:base.source_mode,
    base_coverage:base.totals.coverage,variant_coverage:variant.totals.coverage,coverage_change:variant.totals.coverage-base.totals.coverage,
    base_shortfall:base.totals.shortfall,variant_shortfall:variant.totals.shortfall,shortfall_change:variant.totals.shortfall-base.totals.shortfall,
    base_funding_cost_annual:base.totals.funding_cost_annual,variant_funding_cost_annual:variant.totals.funding_cost_annual,funding_cost_change_annual:variant.totals.funding_cost_annual-base.totals.funding_cost_annual,
    base_lane_cost_annual:base.totals.lane_cost_annual,variant_lane_cost_annual:variant.totals.lane_cost_annual,lane_cost_change_annual:variant.totals.lane_cost_annual-base.totals.lane_cost_annual,
    base_penalty_annual:base.totals.shortfall_penalty_annual,variant_penalty_annual:variant.totals.shortfall_penalty_annual,penalty_change_annual:variant.totals.shortfall_penalty_annual-base.totals.shortfall_penalty_annual,
    base_objective_annual:base.totals.objective_annual,variant_objective_annual:variant.totals.objective_annual,objective_change_annual:variant.totals.objective_annual-base.totals.objective_annual,
    base_stages:base.stages,variant_stages:variant.stages,flows,base_request:request,base_result:base,variant_request:variantRequest,variant_result:variant};
}
