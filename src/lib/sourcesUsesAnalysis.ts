import { laneRequestHash, verifyLaneSolveResponse, type LaneSolveRequest, type LaneSolveResponse } from "./sourcesUsesLaneCost";
import Ajv from "ajv";
import contextSchema from "../../contracts/sources_uses/analysis-context.schema.json";
import { canonicalHash, solveRequestHash, type SolveRequest } from "./sourcesUsesContract";
import { timestampMicros,validDay } from "./sourcesUsesDates";
import { verifySolveResponse,type FundingFlow,type SolveResponse } from "./sourcesUsesSolver";

export interface SourceEvidence { origin:string|null;effective_at:string|null;captured_at:string|null;expires_at:string|null;reconciliation:"RECONCILED"|"UNRECONCILED"|"CONFLICT"|"MISSING";provenance:"user_input"|"warehouse"|"provider"|"sim" }
export interface AnalysisContext {
  schema_version:"sxu-context/1";configuration_hash:string;as_of:string;horizon_days:number;
  sources:{source_id:string;capacity:SourceEvidence|null;rate:SourceEvidence|null;maturity_date:string|null;counterparty:string|null}[];
  uses:{use_id:string;obligation:SourceEvidence|null}[];
  compatibility:{source_id:string;use_id:string;evidence:SourceEvidence|null}[];
  baseline:{configuration_hash:string;as_of:string;currency:string;flows:Omit<FundingFlow,"coverage">[];movement_cost_bps:number|null}|null;
}
export interface AnalysisRequest {api_schema_version:"sxu-analysis/1";solve_request:SolveRequest;context:AnalysisContext}
export interface LaneAnalysisRequest {api_schema_version:"sxu-analysis/2";solve_request:LaneSolveRequest;context:AnalysisContext}
type AnyAnalysisRequest=AnalysisRequest|LaneAnalysisRequest;
type AnySolveResponse=SolveResponse|LaneSolveResponse;
const validate=new Ajv({strict:false}).compile<AnalysisContext>(contextSchema);
const compare=(a:string,b:string)=>a<b?-1:a>b?1:0;
const key=(s:string,u:string)=>JSON.stringify([s,u]);
export function assertAnalysisContext(request:SolveRequest|LaneSolveRequest,input:unknown):asserts input is AnalysisContext {
  if(!validate(input))throw new Error("Evidence file does not match sxu-context/1.");
  const context=input;timestampMicros(context.as_of);
  if(context.configuration_hash!==request.configuration_hash)throw new Error("Evidence belongs to a different configuration.");
  const unique=(values:string[])=>new Set(values).size===values.length;
  if(!unique(context.sources.map(s=>s.source_id))||!unique(context.uses.map(u=>u.use_id))||!unique(context.compatibility.map(r=>key(r.source_id,r.use_id))))throw new Error("Duplicate evidence reference.");
  if(context.sources.some(s=>!request.configuration.sources.some(r=>r.id===s.source_id))||context.uses.some(u=>!request.configuration.uses.some(r=>r.id===u.use_id))||context.compatibility.some(r=>!request.configuration.compatibility.some(c=>c.source_id===r.source_id&&c.use_id===r.use_id)))throw new Error("Unknown evidence reference.");
  for(const row of context.sources)if(row.maturity_date!==null&&!validDay(row.maturity_date))throw new Error("Invalid maturity date.");
  const records=[...context.sources.flatMap(s=>[s.capacity,s.rate]),...context.uses.map(u=>u.obligation),...context.compatibility.map(r=>r.evidence)];
  for(const evidence of records)for(const value of evidence?[evidence.effective_at,evidence.captured_at,evidence.expires_at]:[])if(value!==null)timestampMicros(value);
  if(context.baseline)timestampMicros(context.baseline.as_of);
}
export async function analysisHash(input:AnyAnalysisRequest) {
  const context={...input.context,sources:[...input.context.sources].sort((a,b)=>compare(a.source_id,b.source_id)),uses:[...input.context.uses].sort((a,b)=>compare(a.use_id,b.use_id)),compatibility:[...input.context.compatibility].sort((a,b)=>compare(a.source_id,b.source_id)||compare(a.use_id,b.use_id)),baseline:input.context.baseline?{...input.context.baseline,flows:[...input.context.baseline.flows].sort((a,b)=>compare(a.source_id,b.source_id)||compare(a.use_id,b.use_id))}:null};
  return canonicalHash({api_schema_version:input.api_schema_version,request_hash:input.api_schema_version === "sxu-analysis/2" ? await laneRequestHash(input.solve_request) : await solveRequestHash(input.solve_request),context});
}
export function evidenceStatus(e:SourceEvidence|null,asOf:bigint) {
  if(!e)return "MISSING";
  if(e.reconciliation==="CONFLICT"||(e.effective_at!==null&&e.expires_at!==null&&timestampMicros(e.expires_at)<timestampMicros(e.effective_at)))return "CONFLICT";
  if(e.provenance==="sim")return "SIM";
  if(e.origin===null||e.effective_at===null||e.captured_at===null||e.reconciliation==="MISSING")return "MISSING";
  if(timestampMicros(e.effective_at)>asOf||timestampMicros(e.captured_at)>asOf)return "FUTURE";
  if(e.expires_at!==null&&timestampMicros(e.expires_at)<=asOf)return "EXPIRED";
  if(e.reconciliation!=="RECONCILED")return "UNRECONCILED";
  return "REPORTED";
}
async function comparePlan(payload:AnyAnalysisRequest,solved:AnySolveResponse) {
  const context=payload.context,request=payload.solve_request,baseline=context.baseline;
  const comparison={status:"NO_BASELINE",reason:null as string|null,baseline_cost_annual:null as number|null,proposed_cost_annual:solved.verified?solved.totals!.objective_annual:null,modeled_savings_horizon:null as number|null,movement_nominal:null as number|null,movement_cost:null as number|null,net_savings_horizon:null as number|null,movements:[] as {source_id:string;use_id:string;current_nominal:number;proposed_nominal:number;delta_nominal:number}[]};
  if(!baseline)return comparison;
  const reason=!solved.verified?"PROPOSED_PLAN_UNAVAILABLE":baseline.configuration_hash!==request.configuration_hash?"BASELINE_CONFIGURATION_MISMATCH":baseline.currency!==request.currency?"BASELINE_CURRENCY_MISMATCH":timestampMicros(baseline.as_of)!==timestampMicros(context.as_of)?"BASELINE_ASOF_MISMATCH":null;
  if(reason)return {...comparison,status:"INVALID_BASELINE",reason};
  const c=request.configuration,sources=new Map(c.sources.map(s=>[s.id,s]));
  let totals:SolveResponse["totals"];
  try {
    const flows=baseline.flows.map(f=>({...f,coverage:f.nominal*(1-sources.get(f.source_id)!.haircut_pct/100)}));
    const used=(id:string)=>flows.filter(f=>f.source_id===id).reduce((sum,f)=>sum+f.nominal,0),covered=(id:string)=>flows.filter(f=>f.use_id===id).reduce((sum,f)=>sum+f.coverage,0);
    const coverage=flows.reduce((sum,f)=>sum+f.coverage,0),nominal=flows.reduce((sum,f)=>sum+f.nominal,0);
    const funding=flows.reduce((sum,f)=>sum+f.nominal*sources.get(f.source_id)!.cost_bps/10000,0),gap=(id:string)=>Math.max(0,c.uses.find(u=>u.id===id)!.amount-covered(id));
    const penalty=c.uses.filter(u=>u.policy==="soft").reduce((sum,u)=>sum+gap(u.id)*u.shortfall_penalty_bps/10000,0);
    const unclassified=flows.filter(f=>sources.get(f.source_id)!.internality==="unclassified").reduce((sum,f)=>sum+f.coverage,0);
    const internal=flows.filter(f=>sources.get(f.source_id)!.internality==="internal").reduce((sum,f)=>sum+f.coverage,0);
    totals={nominal,coverage,demand:c.uses.reduce((sum,u)=>sum+u.amount,0),shortfall:c.uses.reduce((sum,u)=>sum+gap(u.id),0),funding_cost_annual:funding,shortfall_penalty_annual:penalty,objective_annual:funding+penalty,unclassified_coverage:unclassified,internalization_rate:coverage>0&&unclassified===0?internal/coverage:null};
    const candidate={...solved,flows,totals,sources:solved.sources.map(s=>({...s,used:used(s.source_id),idle:s.capacity-used(s.source_id)})),uses:solved.uses.map(u=>({...u,coverage:covered(u.use_id),shortfall:gap(u.use_id)}))};
    if (payload.api_schema_version === "sxu-analysis/2") {
      const lane=flows.reduce((sum,f)=>sum+f.nominal*(payload.solve_request.lane_costs.find(row=>row.source_id===f.source_id&&row.use_id===f.use_id)?.cost_bps??0)/10000,0);
      totals={...totals,objective_annual:totals.objective_annual+lane};
      await verifyLaneSolveResponse(payload.solve_request,{...candidate,totals:{...totals,lane_cost_annual:lane}});
    } else await verifySolveResponse(payload.solve_request,candidate);
  }catch{return {...comparison,status:"INVALID_BASELINE",reason:"BASELINE_CONSTRAINT_VIOLATION"};}
  const before=new Map(baseline.flows.map(f=>[key(f.source_id,f.use_id),f.nominal])),after=new Map(solved.flows.map(f=>[key(f.source_id,f.use_id),f.nominal]));
  const pairs=[...new Set([...before.keys(),...after.keys()])].map(k=>JSON.parse(k) as [string,string]).sort((a,b)=>compare(a[0],b[0])||compare(a[1],b[1]));
  const movements=pairs.map(([source_id,use_id])=>{const current_nominal=before.get(key(source_id,use_id))??0,proposed_nominal=after.get(key(source_id,use_id))??0;return {source_id,use_id,current_nominal,proposed_nominal,delta_nominal:proposed_nominal-current_nominal};});
  const moved=movements.reduce((sum,m)=>sum+Math.abs(m.delta_nominal),0),modeled=(totals.objective_annual-solved.totals!.objective_annual)*context.horizon_days/365,cost=baseline.movement_cost_bps===null?null:moved*baseline.movement_cost_bps/10000;
  return {...comparison,status:"COMPARABLE",baseline_cost_annual:totals.objective_annual,modeled_savings_horizon:modeled,movement_nominal:moved,movement_cost:cost,net_savings_horizon:cost===null?null:modeled-cost,movements};
}
export async function analysisReport(payload:AnyAnalysisRequest,solved:AnySolveResponse) {
  assertAnalysisContext(payload.solve_request,payload.context);
  const c=payload.solve_request.configuration,context=payload.context,asOf=timestampMicros(context.as_of);
  const rows:{kind:string;source_id:string|null;use_id:string|null;status:string;evidence:SourceEvidence|null}[]=[];
  const add=(kind:string,source_id:string|null,use_id:string|null,evidence:SourceEvidence|null)=>rows.push({kind,source_id,use_id,status:evidenceStatus(evidence,asOf),evidence});
  for(const source of [...c.sources].sort((a,b)=>compare(a.id,b.id))){const m=context.sources.find(s=>s.source_id===source.id);add("source_capacity",source.id,null,m?.capacity??null);add("source_rate",source.id,null,m?.rate??null);}
  for(const use of [...c.uses].sort((a,b)=>compare(a.id,b.id)))add("use_obligation",null,use.id,context.uses.find(u=>u.use_id===use.id)?.obligation??null);
  for(const rule of [...c.compatibility].sort((a,b)=>compare(a.source_id,b.source_id)||compare(a.use_id,b.use_id)))add("compatibility",rule.source_id,rule.use_id,context.compatibility.find(r=>r.source_id===rule.source_id&&r.use_id===rule.use_id)?.evidence??null);
  return {analysis_hash:await analysisHash(payload),configuration_hash:payload.solve_request.configuration_hash,request_hash:payload.api_schema_version === "sxu-analysis/2" ? await laneRequestHash(payload.solve_request) : await solveRequestHash(payload.solve_request),as_of:context.as_of,horizon_days:context.horizon_days,origin_authenticated:false,contains_sim:solved.source_mode!=="USER_INPUT"||rows.some(r=>r.evidence?.provenance==="sim"),evidence_summary:rows.length&&rows.every(r=>r.status==="REPORTED")?"ALL_REPORTED_ORIGIN_UNVERIFIED":"INCOMPLETE_OR_CONFLICTING",evidence:rows,comparison:await comparePlan(payload,solved)};
}
export type AnalysisReport=Awaited<ReturnType<typeof analysisReport>>;
export function sameReport(a:unknown,b:unknown):boolean {
  if(typeof a==="number"&&typeof b==="number")return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=Math.max(1e-8,1e-9*Math.max(Math.abs(a),Math.abs(b)));
  if(a===b)return true;
  if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((v,i)=>sameReport(v,b[i]));
  if(a&&b&&typeof a==="object"&&typeof b==="object"){const x=a as Record<string,unknown>,y=b as Record<string,unknown>;return Object.keys(x).length===Object.keys(y).length&&Object.keys(x).every(k=>Object.hasOwn(y,k)&&sameReport(x[k],y[k]));}
  return false;
}
export async function verifyAnalysisResponse(payload:AnalysisRequest,input:unknown) {
  const value=input as {solve:unknown;analysis:unknown};const solve=await verifySolveResponse(payload.solve_request,value.solve),analysis=await analysisReport(payload,solve);
  if(!sameReport(value.analysis,analysis))throw new Error("Source evidence or current-plan comparison failed independent checks.");
  return {solve,analysis};
}

export function sameLaneReport(a:unknown,b:unknown):boolean {
  if(typeof a==="number" && typeof b==="number")return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-9*Math.max(Math.abs(a),Math.abs(b));
  if(a===b)return true;
  if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((value,index)=>sameLaneReport(value,b[index]));
  if(a&&b&&typeof a==="object"&&typeof b==="object"){const x=a as Record<string,unknown>,y=b as Record<string,unknown>;return Object.keys(x).length===Object.keys(y).length&&Object.keys(x).every(key=>Object.hasOwn(y,key)&&sameLaneReport(x[key],y[key]));}
  return false;
}
export async function verifyLaneAnalysisResponse(payload:LaneAnalysisRequest,input:unknown) {
  if(payload.api_schema_version!=="sxu-analysis/2")throw new Error("Invalid analysis version.");
  const value=input as {solve:unknown;analysis:unknown};
  if(!value || typeof value!=="object" || Object.keys(value).length!==2 || !Object.hasOwn(value,"solve") || !Object.hasOwn(value,"analysis"))throw new Error("Invalid analysis response.");
  const solve=await verifyLaneSolveResponse(payload.solve_request,value.solve),analysis=await analysisReport(payload,solve);
  if(!sameLaneReport(value.analysis,analysis))throw new Error("Source evidence or current-plan comparison failed independent checks.");
  return {solve,analysis};
}
