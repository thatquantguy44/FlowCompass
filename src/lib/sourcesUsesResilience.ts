import type {LaneResilienceRequest} from "./sourcesUsesLaneResilience";
import type {LaneSolveResponse} from "./sourcesUsesLaneCost";
import Ajv from "ajv";
import schema from "../../contracts/sources_uses/resilience-request.schema.json";
import { assertAnalysisContext,analysisHash,sameReport,verifyAnalysisResponse,verifyLaneAnalysisResponse,type AnalysisRequest } from "./sourcesUsesAnalysis";
import { addCalendarDays,calendarDayNumber } from "./sourcesUsesDates";
import { canonicalHash,configurationHash } from "./sourcesUsesContract";
import { verifySolveResponse,type SolveResponse } from "./sourcesUsesSolver";

export interface ResilienceRequest {api_schema_version:"sxu-resilience/1";analysis_request:AnalysisRequest;horizon_days:1|7|30;retained_fraction:number;source_ids:string[]}
const validate=new Ajv({strict:false}).compile<ResilienceRequest>(schema);
const BUCKETS=["PAST_DUE","TODAY","NEXT_DAY","DAYS_2_7","DAYS_8_30","AFTER_30_DAYS","UNKNOWN"];
export function assertResilienceRequest(input:unknown):asserts input is ResilienceRequest {
  if(!validate(input)||!Number.isFinite(input.retained_fraction))throw new Error("Invalid rollover scenario request.");
  assertAnalysisContext(input.analysis_request.solve_request,input.analysis_request.context);
  if(new Set(input.source_ids).size!==input.source_ids.length||input.source_ids.some(id=>!input.analysis_request.context.sources.some(s=>s.source_id===id&&s.maturity_date!==null)))throw new Error("Selected sources require unique, known maturity dates.");
  addCalendarDays(input.analysis_request.context.as_of.slice(0,10),input.horizon_days);
}
export async function resilienceHash(payload:ResilienceRequest|LaneResilienceRequest) {
  return canonicalHash({api_schema_version:payload.api_schema_version,analysis_hash:await analysisHash(payload.analysis_request),horizon_days:payload.horizon_days,retained_fraction:payload.retained_fraction,source_ids:[...payload.source_ids].sort()});
}
export async function scenarioSolveRequest(payload:ResilienceRequest) {
  const request=structuredClone(payload.analysis_request.solve_request),context=payload.analysis_request.context;
  const cutoff=addCalendarDays(context.as_of.slice(0,10),payload.horizon_days);
  for(const source of request.configuration.sources){const m=context.sources.find(s=>s.source_id===source.id);if(payload.source_ids.includes(source.id)&&m?.maturity_date&&m.maturity_date<=cutoff)source.amount*=payload.retained_fraction;}
  request.configuration_hash=await configurationHash(request.configuration);return request;
}
function bucket(days:number|null){return days===null?"UNKNOWN":days<0?"PAST_DUE":days===0?"TODAY":days===1?"NEXT_DAY":days<=7?"DAYS_2_7":days<=30?"DAYS_8_30":"AFTER_30_DAYS";}
// Python sorts Unicode strings by codepoint, rather than JS UTF-16 or host locale.
function compareText(a:string,b:string){const x=Array.from(a,c=>c.codePointAt(0)!),y=Array.from(b,c=>c.codePointAt(0)!);for(let i=0;i<Math.min(x.length,y.length);i++)if(x[i]!==y[i])return x[i]<y[i]?-1:1;return x.length-y.length;}
type Base=Awaited<ReturnType<typeof verifyAnalysisResponse>>|Awaited<ReturnType<typeof verifyLaneAnalysisResponse>>;
export async function resilienceReport<S extends SolveResponse|LaneSolveResponse>(payload:ResilienceRequest|LaneResilienceRequest,base:Base,scenario:S|null) {
  const analysis=payload.analysis_request,c=analysis.solve_request.configuration,context=analysis.context,anchor=context.as_of.slice(0,10),cutoff=addCalendarDays(anchor,payload.horizon_days);
  const proposed=base.solve.verified?new Map(base.solve.sources.map(s=>[s.source_id,s.used])):null;
  const current=base.analysis.comparison.status==="COMPARABLE"?new Map(c.sources.map(s=>[s.id,0])):null;
  if(current)for(const flow of context.baseline!.flows)current.set(flow.source_id,current.get(flow.source_id)!+flow.nominal);
  const rows=[...c.sources].sort((a,b)=>compareText(a.id,b.id)).map(source=>{
    const metadata=context.sources.find(s=>s.source_id===source.id),maturity=metadata?.maturity_date??null,days=maturity===null?null:calendarDayNumber(maturity)-calendarDayNumber(anchor);
    const selected=payload.source_ids.includes(source.id),expires=days===null?null:days<=payload.horizon_days;
    return {source_id:source.id,label:source.label,legal_entity:source.legal_entity,currency:source.currency,counterparty:metadata?.counterparty??null,maturity_date:maturity,days_to_maturity:days,bucket:bucket(days),capacity:source.amount,proposed_draw:proposed?.get(source.id)??null,current_draw:current?.get(source.id)??null,selected,expires_by_cutoff:expires,capacity_after_scenario:selected&&expires?source.amount*payload.retained_fraction:source.amount};
  });
  const aggregate=(values:typeof rows)=>({source_count:values.length,capacity:values.reduce((n,r)=>n+r.capacity,0),proposed_draw:proposed?values.reduce((n,r)=>n+r.proposed_draw!,0):null,current_draw:current?values.reduce((n,r)=>n+r.current_draw!,0):null});
  const totals={...aggregate(rows),unknown_maturity_capacity:rows.filter(r=>r.maturity_date===null).reduce((n,r)=>n+r.capacity,0),unknown_counterparty_capacity:rows.filter(r=>r.counterparty===null).reduce((n,r)=>n+r.capacity,0),past_due_capacity:rows.filter(r=>r.bucket==="PAST_DUE").reduce((n,r)=>n+r.capacity,0)};
  const groups=new Map<string,{counterparty:string|null;legal_entity:string;currency:string;rows:typeof rows}>();
  for(const row of rows){const key=JSON.stringify([row.counterparty,row.legal_entity,row.currency]);if(!groups.has(key))groups.set(key,{counterparty:row.counterparty,legal_entity:row.legal_entity,currency:row.currency,rows:[]});groups.get(key)!.rows.push(row);}
  const counterparties=[...groups.values()].sort((a,b)=>Number(a.counterparty!==null)-Number(b.counterparty!==null)||compareText(a.counterparty??"",b.counterparty??"")||compareText(a.legal_entity,b.legal_entity)||compareText(a.currency,b.currency)).map(g=>({counterparty:g.counterparty,legal_entity:g.legal_entity,currency:g.currency,...aggregate(g.rows)}));
  const changes=rows.filter(r=>r.capacity!==r.capacity_after_scenario).map(r=>({source_id:r.source_id,original_capacity:r.capacity,scenario_capacity:r.capacity_after_scenario}));
  const stress=scenario===null?null:{mode:"NON_ROLL_WHAT_IF",source_ids:[...payload.source_ids].sort(),retained_fraction:payload.retained_fraction,affected_sources:changes.map(r=>r.source_id),capacity_changes:changes,result:scenario,funding_cost_change_annual:scenario.verified&&base.solve.verified?scenario.totals!.funding_cost_annual-base.solve.totals!.funding_cost_annual:null};
  const incomplete=base.analysis.evidence_summary!=="ALL_REPORTED_ORIGIN_UNVERIFIED"||totals.unknown_maturity_capacity>0||totals.unknown_counterparty_capacity>0||totals.past_due_capacity>0||!base.solve.verified;
  return {resilience_hash:await resilienceHash(payload),as_of:context.as_of,cutoff_date:cutoff,horizon_days:payload.horizon_days,day_basis:"CALENDAR_DATES_IN_ASOF_OFFSET",mode:"DETERMINISTIC_WHAT_IF",qualification:incomplete?"INCOMPLETE":"DECLARED_INPUTS_ONLY",origin_authenticated:false,contains_sim:base.analysis.contains_sim,totals,sources:rows,ladder:BUCKETS.map(name=>({bucket:name,...aggregate(rows.filter(r=>r.bucket===name))})),counterparties,scenario:stress,assumptions:["UNSELECTED_SOURCES_HELD_CONSTANT","RATES_HAIRCUTS_ELIGIBILITY_HELD_CONSTANT","NO_BUSINESS_CALENDAR_OR_INTRADAY_CUTOFF_MODEL","UNKNOWN_MATURITIES_AND_COUNTERPARTIES_NOT_INFERRED","CAPACITY_IS_NOT_CURRENT_BORROWING","NO_FUNDING_AVAILABILITY_FORECAST"]};
}
export async function verifyResilienceResponse(payload:ResilienceRequest,input:unknown) {
  assertResilienceRequest(payload);
  const value=input as {base:unknown;resilience:{scenario:{result:unknown}|null}};
  const base=await verifyAnalysisResponse(payload.analysis_request,value.base);
  if((value.resilience.scenario===null)!==(payload.source_ids.length===0))throw new Error("Rollover response omitted or invented a scenario.");
  const scenario=payload.source_ids.length?await verifySolveResponse(await scenarioSolveRequest(payload),value.resilience.scenario!.result):null;
  const resilience=await resilienceReport(payload,base,scenario);
  if(!sameReport(value.resilience,resilience))throw new Error("Maturity or non-roll results failed independent reconciliation.");
  return {base,resilience};
}
