import Ajv from "ajv";
import schema from "../../contracts/decision_lab/request-v1.schema.json";
import { canonicalHash, canonicalJson, configurationHash, type SolveRequest } from "./sourcesUsesContract";
import { verifySolveResponse, type SolveResponse } from "./sourcesUsesSolver";
import { timestampMicros } from "./sourcesUsesDates";
import { compatibilityDecision } from "./sourcesUsesCompatibility";
import type { SourceEvidence } from "./sourcesUsesAnalysis";

export interface TimingConstraints {schema_version:"sxu-timing-constraints/1";as_of:string;sources:{source_id:string;instruction_at:string;available_at:string;cutoff_at:string;time_to_cash_minutes:number;calendar:"OPEN"|"CLOSED";evidence:SourceEvidence}[];uses:{use_id:string;deadline_at:string;evidence:SourceEvidence}[]}
export interface PermissionChange {source_id:string;use_id:string;status:"allowed"|"denied";policy_ref:string;effective_at:string;expires_at:string}
export interface ReserveFrontier {schema_version:"sxu-reserve-frontier/1";targets_pct:number[];reservation_cost_bps:Record<string,number>;scenarios:{id:string;retained:Record<string,number>}[]}
export interface DecisionRequest {schema_version:"sxu-decision-lab/1";solve_request:SolveRequest;as_of:string;timing:TimingConstraints|null;permission_changes:PermissionChange[];frontier:ReserveFrontier|null}
export interface FrontierPoint {target_pct:number;status:SolveResponse["status"];verified:boolean;reservations:{source_id:string;nominal:number}[];scenarios:{id:string;flows:SolveResponse["flows"];coverage:number;shortfall:number}[];base_funding_cost_annual:number|null;reservation_cost_annual:number|null;total_cost_annual:number|null;verification:{primal:boolean;dual:boolean;business:boolean}}
export interface EntityRow {legal_entity:string;currency:string;nominal_capacity:number;demand:number;source_draw:number|null;coverage:number|null;shortfall:number|null;idle_nominal:number|null;inbound_coverage:number|null;outbound_nominal:number|null;denied_cross_entity_lanes:{source_id:string;use_id:string;allowed:boolean;reason:string}[]}
interface ScenarioResult {request:SolveRequest;result:SolveResponse;entities:{verified:boolean;rows:EntityRow[];permission_authenticated:false}}
export interface DecisionResult {schema_version:"sxu-decision-result/1";request_hash:string;base:ScenarioResult;timed:(ScenarioResult&{excluded_lanes:{source_id:string;use_id:string;reason:string}[]})|null;permission:(ScenarioResult&{permission_authenticated:false})|null;frontier:{schema_version:"sxu-reserve-frontier-result/1";base_scenario_id:string;cost_basis:"annual_reservation_charge_plus_base_drawn_funding";points:FrontierPoint[]}|null;origin_authenticated:false}
const validate=new Ajv({strict:false,allErrors:true}).compile<DecisionRequest>(schema);
const compare=(a:string,b:string)=>a<b?-1:a>b?1:0;
function fail():never {throw new Error("Decision result or request does not reconcile with the funding inputs.");}
function keys(value:unknown,names:string[]) {if(!value||typeof value!=="object"||Array.isArray(value)||JSON.stringify(Object.keys(value).sort())!==JSON.stringify([...names].sort()))fail();}
const close=(a:number,b:number)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=Math.max(1e-8,1e-9*Math.max(Math.abs(a),Math.abs(b)));
export function reconcile(actual:unknown,expected:unknown):void {
  if(typeof expected==="number"){if(typeof actual!=="number"||!close(actual,expected))fail();return;}
  if(expected===null||typeof expected!=="object"){if(actual!==expected)fail();return;}
  if(!actual||typeof actual!=="object"||Array.isArray(actual)!==Array.isArray(expected))fail();
  if(Object.keys(actual).sort().join("|")!==Object.keys(expected).sort().join("|"))fail();
  for(const key of Object.keys(expected))reconcile((actual as Record<string,unknown>)[key],(expected as Record<string,unknown>)[key]);
}
function pairs(request:SolveRequest) {
  return [...request.configuration.sources].sort((a,b)=>compare(a.id,b.id)).flatMap(s=>[...request.configuration.uses].sort((a,b)=>compare(a.id,b.id)).map(u=>({source_id:s.id,use_id:u.id,...compatibilityDecision({source_currency:s.currency,use_currency:u.currency,source_entity:s.legal_entity,use_entity:u.legal_entity,status:request.configuration.compatibility.find(r=>r.source_id===s.id&&r.use_id===u.id)?.status})})));
}
function checkEvidence(e:SourceEvidence,asOf:bigint) {
  if(e.reconciliation!=="RECONCILED"||!e.origin||!e.effective_at||!e.captured_at||!e.expires_at)fail();
  const effective=timestampMicros(e.effective_at),captured=timestampMicros(e.captured_at);
  if(effective>captured||captured>asOf||timestampMicros(e.expires_at)<=asOf)fail();
}
export async function timedRequest(request:SolveRequest,timing:TimingConstraints) {
  const asOf=timestampMicros(timing.as_of),arrivals=new Map<string,bigint>(),deadlines=new Map<string,bigint>(),blocked=new Map<string,string>();
  for(const s of timing.sources){checkEvidence(s.evidence,asOf);const instruction=timestampMicros(s.instruction_at),available=timestampMicros(s.available_at);if(available<instruction+BigInt(s.time_to_cash_minutes)*60_000_000n)fail();arrivals.set(s.source_id,available<asOf?asOf:available);if(s.calendar==="CLOSED")blocked.set(s.source_id,"CALENDAR_CLOSED");else if(instruction>timestampMicros(s.cutoff_at))blocked.set(s.source_id,"CUTOFF_MISSED");}
  for(const u of timing.uses){checkEvidence(u.evidence,asOf);const deadline=timestampMicros(u.deadline_at);if(deadline<asOf)fail();deadlines.set(u.use_id,deadline);}
  if(!request.configuration.uses.some(u=>u.amount>0))fail();
  const configuration=structuredClone(request.configuration),excluded:{source_id:string;use_id:string;reason:string}[]=[];
  for(const pair of pairs(request))if(pair.allowed){const reason=blocked.get(pair.source_id)||(arrivals.get(pair.source_id)!>deadlines.get(pair.use_id)!?"ARRIVES_AFTER_DEADLINE":null);if(reason){configuration.compatibility.find(r=>r.source_id===pair.source_id&&r.use_id===pair.use_id)!.status="denied";excluded.push({source_id:pair.source_id,use_id:pair.use_id,reason});}}
  return {request:{...request,configuration,configuration_hash:await configurationHash(configuration)},excluded};
}
export async function permissionRequest(request:SolveRequest,changes:PermissionChange[]) {
  const configuration=structuredClone(request.configuration);
  for(const change of changes){const rule=configuration.compatibility.find(r=>r.source_id===change.source_id&&r.use_id===change.use_id);if(rule)rule.status=change.status;else configuration.compatibility.push({source_id:change.source_id,use_id:change.use_id,status:change.status,note:"Declared permission what-if",provenance:"user_input"});}
  return {...request,configuration,configuration_hash:await configurationHash(configuration)};
}
export async function assertDecisionRequest(raw:unknown):Promise<DecisionRequest> {
  if(!validate(raw))fail();const r=raw,request=r.solve_request,c=request.configuration,asOf=timestampMicros(r.as_of);
  if(await configurationHash(c)!==request.configuration_hash)fail();
  const sources=c.sources.map(s=>s.id).sort(),uses=c.uses.map(u=>u.id).sort();
  if(r.timing){if(timestampMicros(r.timing.as_of)!==asOf||JSON.stringify(r.timing.sources.map(s=>s.source_id).sort())!==JSON.stringify(sources)||JSON.stringify(r.timing.uses.map(u=>u.use_id).sort())!==JSON.stringify(uses))fail();await timedRequest(request,r.timing);}
  const seen=new Set<string>();for(const change of r.permission_changes){const key=JSON.stringify([change.source_id,change.use_id]);if(!sources.includes(change.source_id)||!uses.includes(change.use_id)||seen.has(key)||timestampMicros(change.effective_at)>asOf||timestampMicros(change.expires_at)<=asOf)fail();seen.add(key);}
  if(r.frontier){const f=r.frontier;if(f.targets_pct.some(v=>v>0&&v<1e-4)||f.scenarios.some(s=>Object.values(s.retained).some(v=>v>0&&v<1e-6)))fail();if(new Set(f.targets_pct).size!==f.targets_pct.length||f.targets_pct.some((v,i)=>i>0&&v<=f.targets_pct[i-1])||JSON.stringify(Object.keys(f.reservation_cost_bps).sort())!==JSON.stringify(sources)||new Set(f.scenarios.map(s=>s.id)).size!==f.scenarios.length||!f.scenarios.some(s=>Object.values(s.retained).every(v=>v===1)))fail();for(const scenario of f.scenarios)if(JSON.stringify(Object.keys(scenario.retained).sort())!==JSON.stringify(sources))fail();}
  return r;
}
export function entityReport(request:SolveRequest,result:SolveResponse) {
  const c=request.configuration,verified=result.verified&&result.status==="optimal";
  const rows=[...new Set([...c.sources,...c.uses].map(r=>r.legal_entity))].sort().map(entity=>{
    const owned=c.sources.filter(s=>s.legal_entity===entity),obligations=c.uses.filter(u=>u.legal_entity===entity),sids=new Set(owned.map(s=>s.id)),uids=new Set(obligations.map(u=>u.id));
    const sum=(values:number[])=>values.reduce((a,b)=>a+b,0),capacity=sum(owned.map(s=>s.amount)),demand=sum(obligations.map(u=>u.amount));
    const draw=verified?sum(result.flows.filter(f=>sids.has(f.source_id)).map(f=>f.nominal)):null,coverage=verified?sum(result.flows.filter(f=>uids.has(f.use_id)).map(f=>f.coverage)):null;
    return {legal_entity:entity,currency:request.currency,nominal_capacity:capacity,demand,source_draw:draw,coverage,shortfall:verified?Math.max(0,demand-coverage!):null,idle_nominal:verified?Math.max(0,capacity-draw!):null,inbound_coverage:verified?sum(result.flows.filter(f=>uids.has(f.use_id)&&!sids.has(f.source_id)).map(f=>f.coverage)):null,outbound_nominal:verified?sum(result.flows.filter(f=>sids.has(f.source_id)&&!uids.has(f.use_id)).map(f=>f.nominal)):null,denied_cross_entity_lanes:pairs(request).filter(p=>sids.has(p.source_id)&&!uids.has(p.use_id)&&!p.allowed)};
  });return {verified,rows,permission_authenticated:false};
}
export function verifyFrontier(request:SolveRequest,f:ReserveFrontier,base:SolveResponse,output:DecisionResult["frontier"]) {
  keys(output,["schema_version","base_scenario_id","cost_basis","points"]);if(!output)fail();const baseId=f.scenarios.find(s=>Object.values(s.retained).every(v=>v===1))!.id;
  if(output.schema_version!=="sxu-reserve-frontier-result/1"||output.base_scenario_id!==baseId||output.cost_basis!=="annual_reservation_charge_plus_base_drawn_funding"||output.points.length!==f.targets_pct.length)fail();
  const allowed=new Set(pairs(request).filter(p=>p.allowed).map(p=>JSON.stringify([p.source_id,p.use_id])));
  let lastCost:number|null=null;
  output.points.forEach((point,index)=>{
    keys(point,["target_pct","status","verified","reservations","scenarios","base_funding_cost_annual","reservation_cost_annual","total_cost_annual","verification"]);
    keys(point.verification,["primal","dual","business"]);if(typeof point.verified!=="boolean"||Object.values(point.verification).some(v=>typeof v!=="boolean")||!Array.isArray(point.reservations)||!Array.isArray(point.scenarios))fail();
    point.reservations.forEach(r=>keys(r,["source_id","nominal"]));point.scenarios.forEach(s=>{keys(s,["id","flows","coverage","shortfall"]);s.flows.forEach(f=>keys(f,["source_id","use_id","nominal","coverage"]));});
    if(point.target_pct!==f.targets_pct[index])fail();
    if(!point.verified){if(point.status==="optimal"||!["infeasible","unverified","error","limit","unbounded"].includes(point.status)||point.reservations.length||point.scenarios.length||point.total_cost_annual!==null||point.base_funding_cost_annual!==null||point.reservation_cost_annual!==null)fail();return;}
    if(point.status!=="optimal"||!base.verified||(point.verification.primal!==true||point.verification.dual!==true||point.verification.business!==true))fail();
    const reserved=new Map(point.reservations.map(r=>[r.source_id,r.nominal]));
    if(reserved.size!==point.reservations.length||reserved.size!==request.configuration.sources.length||point.scenarios.length!==f.scenarios.length||new Set(point.scenarios.map(s=>s.id)).size!==f.scenarios.length)fail();
    let charge=0,baseCost=0;
    for(const source of request.configuration.sources){const y=reserved.get(source.id);if(y===undefined||!Number.isFinite(y)||y<0||y>source.amount+1e-9*Math.max(1,source.amount))fail();charge+=y*f.reservation_cost_bps[source.id]/10000;}
    for(const scenario of f.scenarios){const reported=point.scenarios.find(s=>s.id===scenario.id);if(!reported)fail();const seen=new Set<string>(),draws=new Map<string,number>(),coverage=new Map<string,number>();
      for(const flow of reported.flows){const source=request.configuration.sources.find(s=>s.id===flow.source_id),use=request.configuration.uses.find(u=>u.id===flow.use_id),key=JSON.stringify([flow.source_id,flow.use_id]);if(!source||!use||seen.has(key)||!Number.isFinite(flow.nominal)||flow.nominal<0||!allowed.has(key)||!close(flow.coverage,flow.nominal*(1-source.haircut_pct/100)))fail();seen.add(key);for(const maximum of [source.maximum,use.maximum])if(maximum!==null&&flow.nominal>maximum+1e-9*Math.max(1,maximum))fail();draws.set(source.id,(draws.get(source.id)??0)+flow.nominal);coverage.set(use.id,(coverage.get(use.id)??0)+flow.coverage);if(scenario.id===baseId)baseCost+=flow.nominal*source.cost_bps/10000;}
      for(const source of request.configuration.sources){const limit=reserved.get(source.id)!*scenario.retained[source.id];if((draws.get(source.id)??0)>limit+1e-9*Math.max(1,limit))fail();}
      for(const use of request.configuration.uses){const amount=coverage.get(use.id)??0,minimum=use.policy==="hard"?use.amount:scenario.id===baseId?0:use.amount*point.target_pct/100;if(amount>use.amount+1e-9*Math.max(1,use.amount)||amount<minimum-1e-9*Math.max(1,use.amount))fail();}
      const covered=[...coverage.values()].reduce((a,b)=>a+b,0),demand=request.configuration.uses.reduce((a,b)=>a+b.amount,0);if(!close(reported.coverage,covered)||!close(reported.shortfall,demand-covered))fail();
      if(scenario.id===baseId)for(const stage of base.stages){const gap=request.configuration.uses.filter(u=>u.policy==="soft"&&u.priority_tier===stage.tier).reduce((sum,u)=>sum+(u.amount-(coverage.get(u.id)??0))*u.shortfall_penalty_bps,0);if(!close(gap,stage.weighted_shortfall))fail();}
    }
    if(point.base_funding_cost_annual===null||point.reservation_cost_annual===null||point.total_cost_annual===null||!close(point.base_funding_cost_annual,baseCost)||!close(point.reservation_cost_annual,charge)||!close(point.total_cost_annual,charge+baseCost)||lastCost!==null&&point.total_cost_annual<lastCost-1e-8)fail();lastCost=point.total_cost_annual;
  });
}
export async function verifyDecisionResponse(input:DecisionRequest,raw:unknown):Promise<DecisionResult> {
  await assertDecisionRequest(input);keys(raw,["schema_version","request_hash","base","timed","permission","frontier","origin_authenticated"]);const r=raw as DecisionResult;
  if(!r||r.schema_version!=="sxu-decision-result/1"||r.request_hash!==await canonicalHash(input)||r.origin_authenticated!==false)fail();
  async function scenario(actual:ScenarioResult,expected:SolveRequest,extra:string[]=[]){keys(actual,["request","result","entities",...extra]);if(canonicalJson(actual.request)!==canonicalJson(expected))fail();const solved=await verifySolveResponse(expected,actual.result);reconcile(actual.entities,entityReport(expected,solved));}
  await scenario(r.base,input.solve_request);
  if(input.timing){if(!r.timed)fail();const timed=await timedRequest(input.solve_request,input.timing);reconcile(r.timed.excluded_lanes,timed.excluded);await scenario(r.timed,timed.request,["excluded_lanes"]);}else if(r.timed!==null)fail();
  if(input.permission_changes.length){if(!r.permission||r.permission.permission_authenticated!==false)fail();await scenario(r.permission,await permissionRequest(input.solve_request,input.permission_changes),["permission_authenticated"]);}else if(r.permission!==null)fail();
  if(input.frontier)verifyFrontier(input.solve_request,input.frontier,r.base.result,r.frontier);else if(r.frontier!==null)fail();
  return r;
}
