import { verifyLaneSolveResponse, type LaneSolveRequest } from "./sourcesUsesLaneCost";
import { BENCHMARK_FRED_IDS, defOf } from "@/data/benchmarkRates";
import { BENCHMARK_AS_OF_TIME_ZONE, benchmarkAsOfDate } from "./benchmarkAsOf";
import type { QualifiedBenchmarkResponse } from "./benchmarkQualified";
import { canonicalHash, configurationHash, type SolveRequest } from "./sourcesUsesContract";
import { validDay, timestampMicros } from "./sourcesUsesDates";
import { verifySolveResponse } from "./sourcesUsesSolver";
import { verifiedPlanHash } from "./sourcesUsesPlanHash";
import { addDecimal, compareDecimal, decimal, decimalNumber, decimalString, multiplyDecimal, type Decimal } from "./sourcesUsesDecimal";
import type { CollateralEvidence } from "./sourcesUsesCollateral";

type Component = "desk_spread" | "tenor" | "haircut" | "entity_transfer" | "contingency";
const components:Component[]=["desk_spread","tenor","haircut","entity_transfer","contingency"];
type SourceTerms = {source_id:string;benchmark_id:string|null;desk_spread_bps:number|null;tenor_bps:number|null;haircut_bps:number|null;entity_transfer_bps:number|null;contingency_bps:number|null;evidence:CollateralEvidence};
export interface CostAttributionInput {schema_version:"sxu-cost-attribution/1";configuration_hash:string;request_hash:string;horizon_days:number;sources:SourceTerms[]}
interface SourceReport {source_id:string;nominal_draw:number;benchmark_id:string;benchmark_bps:number;observation_date:string;ingested_at:string;source_url:string;native_unit:string;display_unit:string;provider:string;evidence_methods:string[];firm_origin:string;firm_components_bps:Record<Component,number>;annual_exact:Record<"benchmark"|Component,string>}
interface Totals {lane_cost?:number;benchmark:number;desk_spread:number;tenor:number;haircut:number;entity_transfer:number;contingency:number;funding_cost:number;shortfall_penalty:number;objective:number}
const compare=(a:string,b:string)=>a<b?-1:a>b?1:0;
const invalid=():never=>{throw new Error("Invalid funding-cost attribution input.");};
function shape(value:unknown,keys:readonly string[]) {if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).length!==keys.length||keys.some(k=>!Object.hasOwn(value,k)))invalid();}
function stamp(value:unknown):bigint|null {if(value===null)return null;if(typeof value!=="string")return invalid();return timestampMicros(value);}
function evidenceIssues(e:CollateralEvidence,asOf:bigint,label:string):string[] {
  shape(e,["origin","effective_at","captured_at","expires_at","provenance","reconciliation"]);
  if(e.origin!==null&&(typeof e.origin!=="string"||e.origin.length>256))invalid();
  if(!["user_input","warehouse","provider","sim"].includes(e.provenance)||!["RECONCILED","UNRECONCILED","CONFLICT","MISSING"].includes(e.reconciliation))invalid();
  const effective=stamp(e.effective_at),captured=stamp(e.captured_at),expires=stamp(e.expires_at),issues:string[]=[];
  if(!e.origin?.trim()||effective===null||captured===null)issues.push(`${label}: firm terms evidence missing`);
  if(expires===null)issues.push(`${label}: firm terms expiry unknown`);
  if((effective!==null&&effective>asOf)||(captured!==null&&captured>asOf))issues.push(`${label}: firm terms after as-of`);
  if(expires!==null&&expires<=asOf)issues.push(`${label}: firm terms expired`);
  if(effective!==null&&expires!==null&&expires<effective)issues.push(`${label}: conflicting term dates`);
  if(e.reconciliation!=="RECONCILED")issues.push(`${label}: firm terms ${e.reconciliation.toLowerCase()}`);
  return issues;
}
const zero=()=>decimal(0);
const divided=(value:Decimal,places:number):Decimal=>({...value,exponent:value.exponent-places});
const cost=(draw:number,bps:Decimal)=>divided(multiplyDecimal(decimal(draw),bps),4);

/** Uses only the separately validated qualified-benchmark response; no rate fallback. */
export async function attributeFundingCosts(request:SolveRequest|LaneSolveRequest,inputResult:unknown,value:CostAttributionInput,board:QualifiedBenchmarkResponse,now:Date=new Date()) {
  const result=request.api_schema_version === "2.0.0" ? await verifyLaneSolveResponse(request,inputResult) : await verifySolveResponse(request,inputResult);
  if(!result.verified||result.status!=="optimal"||!result.totals)throw new Error("A verified funding allocation is required.");
  if(request.api_schema_version === "1.0.0" && await configurationHash(request.configuration)!==request.configuration_hash)throw new Error("Configuration hash mismatch.");
  shape(value,["schema_version","configuration_hash","request_hash","horizon_days","sources"]);
  if(value.schema_version!=="sxu-cost-attribution/1"||value.configuration_hash!==request.configuration_hash||value.request_hash!==result.request_hash||!Number.isInteger(value.horizon_days)||value.horizon_days<1||value.horizon_days>3650||!Array.isArray(value.sources)||value.sources.length>50)invalid();
  if(!board||!["DB","ERR"].includes(board.source)||!Array.isArray(board.series)||typeof board.checkedAt!=="string")throw new Error("Qualified benchmark response is unavailable or invalid.");
  const checkedAt=timestampMicros(board.checkedAt);
  if(!Number.isFinite(now.getTime())||checkedAt>BigInt(now.getTime())*1000n)throw new Error("Benchmark check time is in the future.");
  if(board.asOfTimeZone!==BENCHMARK_AS_OF_TIME_ZONE||board.asOfDate!==benchmarkAsOfDate(new Date(board.checkedAt)))throw new Error("Benchmark as-of is invalid.");
  if(new Set(board.series.map(s=>s.id)).size!==board.series.length)throw new Error("Duplicate benchmark series.");
  const sourceIds=new Set(request.configuration.sources.map(s=>s.id));
  if(new Set(value.sources.map(s=>s.source_id)).size!==value.sources.length||value.sources.some(s=>!sourceIds.has(s.source_id)))throw new Error("Duplicate or unknown funding source.");
  const issues:string[]=[],unreconciled:string[]=[],reports:SourceReport[]=[],benchmarks:unknown[]=[],annualParts:Record<"benchmark"|Component,Decimal>={benchmark:zero(),desk_spread:zero(),tenor:zero(),haircut:zero(),entity_transfer:zero(),contingency:zero()};
  const used=result.sources.filter(s=>s.used>0);
  if(!used.length)throw new Error("At least one positive funding draw is required.");
  let containsSim=result.source_mode!=="USER_INPUT";
  for(const row of [...value.sources].sort((a,b)=>compare(a.source_id,b.source_id))) {
    shape(row,["source_id","benchmark_id","desk_spread_bps","tenor_bps","haircut_bps","entity_transfer_bps","contingency_bps","evidence"]);
    if(row.benchmark_id!==null&&(typeof row.benchmark_id!=="string"||row.benchmark_id.length>128))invalid();
    for(const name of components){const n=row[`${name}_bps`];if(n!==null&&(typeof n!=="number"||!Number.isFinite(n)||Math.abs(n)>1e7))invalid();}
    const termsIssues=evidenceIssues(row.evidence,checkedAt,`Source ${row.source_id}`);
    if(row.evidence.provenance==="sim")containsSim=true;
    const draw=used.find(s=>s.source_id===row.source_id);if(!draw)continue;
    issues.push(...termsIssues);
    if(components.some(name=>row[`${name}_bps`]===null))issues.push(`Source ${row.source_id}: cost component missing`);
    const def=row.benchmark_id?defOf(row.benchmark_id):undefined,series=board.series.find(s=>s.id===row.benchmark_id),last=Array.isArray(series?.observations)?series.observations.at(-1):undefined;
    if(board.source!=="DB"||!def||!BENCHMARK_FRED_IDS.includes(def.id)||!["%","bps"].includes(def.unit)||!series||series.status!=="available"||series.freshness!=="fresh"||series.provider!=="FRED"||series.displayUnit!==def.unit||series.sourceUrl!==`https://fred.stlouisfed.org/series/${encodeURIComponent(def.id)}`||!series.nativeUnit||!series.frequency||!Array.isArray(series.evidenceMethods)||!series.evidenceMethods.length||series.evidenceMethods.some(method=>!["provider-receipt","audited-repair-capture"].includes(method))||series.publishedAt!==null||!series.observationDate||!validDay(series.observationDate)||series.observationDate>board.asOfDate||!series.ingestedAt||!last||last.date!==series.observationDate||typeof last.value!=="number"||!Number.isFinite(last.value)) {issues.push(`Source ${row.source_id}: qualified fresh benchmark unavailable`);continue;}
    const native=series.nativeUnit.trim().toLowerCase();
    const compatible=def.unit==="%"?/^percent(?: per annum)?$/.test(native):/^(percent(?: per annum)?|basis points|bps)$/.test(native);
    let previous="",historyValid=Array.isArray(series.observations)&&series.observations.every(observation=>{
      const valid=!!observation&&typeof observation.date==="string"&&validDay(observation.date)&&observation.date>previous&&observation.date<=board.asOfDate&&typeof observation.value==="number"&&Number.isFinite(observation.value);
      previous=observation?.date??"";return valid;
    });
    historyValid=historyValid&&series.latestRetainedDate===series.observationDate;
    if(!compatible||!historyValid){issues.push(`Source ${row.source_id}: benchmark units or history invalid`);continue;}
    let ingested:bigint;try{ingested=timestampMicros(series.ingestedAt);}catch{issues.push(`Source ${row.source_id}: benchmark ingestion timestamp invalid`);continue;}
    const age=Math.floor((Date.parse(`${board.asOfDate}T00:00:00Z`)-Date.parse(`${series.observationDate}T00:00:00Z`))/86400000);
    const thresholds:Record<string,number>={d:5,w:10,m:45,q:110,a:400},limit=thresholds[series.frequency.toLowerCase().slice(0,1)];
    if(ingested>checkedAt||benchmarkAsOfDate(new Date(series.ingestedAt))<series.observationDate||limit===undefined||age<0||age>limit){issues.push(`Source ${row.source_id}: benchmark timestamp or freshness invalid`);continue;}
    if(termsIssues.length||components.some(name=>row[`${name}_bps`]===null))continue;
    const benchmark=def.unit==="%"?multiplyDecimal(decimal(last.value),decimal(100)):decimal(last.value);
    let quote=benchmark;
    for(const name of components)quote=addDecimal(quote,decimal(row[`${name}_bps`]!));
    const source=request.configuration.sources.find(s=>s.id===row.source_id)!;
    if(compareDecimal(quote,decimal(source.cost_bps))!==0)unreconciled.push(`Source ${row.source_id}: components do not equal the configured funding rate`);
    annualParts.benchmark=addDecimal(annualParts.benchmark,cost(draw.used,benchmark));
    for(const name of components)annualParts[name]=addDecimal(annualParts[name],cost(draw.used,decimal(row[`${name}_bps`]!)));
    const firmComponents=Object.fromEntries(components.map(name=>[name,row[`${name}_bps`]!])) as Record<Component,number>;
    const sourceAnnual=Object.fromEntries([["benchmark",decimalString(cost(draw.used,benchmark))],...components.map(name=>[name,decimalString(cost(draw.used,decimal(row[`${name}_bps`]!)))])]) as Record<"benchmark"|Component,string>;
    reports.push({source_id:row.source_id,nominal_draw:draw.used,benchmark_id:def.id,benchmark_bps:decimalNumber(benchmark),observation_date:series.observationDate,ingested_at:series.ingestedAt,source_url:series.sourceUrl,native_unit:series.nativeUnit,display_unit:series.displayUnit,provider:series.provider,evidence_methods:[...series.evidenceMethods].sort(compare),firm_origin:row.evidence.origin!,firm_components_bps:firmComponents,annual_exact:sourceAnnual});
    benchmarks.push({id:def.id,value:last.value,unit:def.unit,observation_date:series.observationDate,ingested_at:series.ingestedAt,source_url:series.sourceUrl,native_unit:series.nativeUnit,evidence_methods:[...series.evidenceMethods].sort(compare)});
  }
  for(const draw of used)if(!value.sources.some(s=>s.source_id===draw.source_id))issues.push(`Source ${draw.source_id}: cost terms missing`);
  let laneAnnual=zero();
  const laneDetails:{source_id:string;use_id:string;nominal:number;cost_bps:number|null;provenance:"user_input"|"sim"|null;annual_exact:string|null}[]=[];
  if(request.api_schema_version === "2.0.0") for(const flow of result.flows.filter(row=>row.nominal>0)) {
    const lane=request.lane_costs.find(row=>row.source_id===flow.source_id && row.use_id===flow.use_id);
    if(!lane) issues.push(`Lane ${flow.source_id} → ${flow.use_id}: cost unreported; modeled as zero`);
    else laneAnnual=addDecimal(laneAnnual,cost(flow.nominal,decimal(lane.cost_bps)));
    laneDetails.push({source_id:flow.source_id,use_id:flow.use_id,nominal:flow.nominal,cost_bps:lane?.cost_bps??null,provenance:lane?.provenance??null,annual_exact:lane?decimalString(cost(flow.nominal,decimal(lane.cost_bps))):null});
  }
  const planHash=await verifiedPlanHash(result),attributionHash=await canonicalHash({plan_hash:planHash,terms:{...value,sources:[...value.sources].sort((a,b)=>compare(a.source_id,b.source_id))},benchmark_checked_at:board.checkedAt,benchmarks});
  const base={...(request.api_schema_version === "2.0.0" ? {lane_details:laneDetails} : {}),attribution_hash:attributionHash,plan_hash:planHash,as_of:board.checkedAt,as_of_date:board.asOfDate,as_of_time_zone:board.asOfTimeZone,firm_origin_authenticated:false,contains_sim:containsSim,horizon_days:value.horizon_days};
  if(issues.length)return {...base,status:"INCOMPLETE" as const,issues:[...issues,...unreconciled],sources:[] as SourceReport[],annual:null,horizon:null};
  if(unreconciled.length)return {...base,status:"UNRECONCILED" as const,issues:unreconciled,sources:[] as SourceReport[],annual:null,horizon:null};
  const funding=Object.values(annualParts).reduce(addDecimal,zero()),penalty=decimal(result.totals.shortfall_penalty_annual),objective=addDecimal(addDecimal(funding,penalty),laneAnnual);
  const close=(a:number,b:number)=>Math.abs(a-b)<=Math.max(1e-8,1e-9*Math.max(Math.abs(a),Math.abs(b)));
  if(!close(decimalNumber(funding),result.totals.funding_cost_annual)||!close(decimalNumber(objective),result.totals.objective_annual))throw new Error("Attribution does not reconcile to the verified objective.");
  const annual:Totals={...(request.api_schema_version === "2.0.0" ? {lane_cost:decimalNumber(laneAnnual)} : {}),benchmark:decimalNumber(annualParts.benchmark),desk_spread:decimalNumber(annualParts.desk_spread),tenor:decimalNumber(annualParts.tenor),haircut:decimalNumber(annualParts.haircut),entity_transfer:decimalNumber(annualParts.entity_transfer),contingency:decimalNumber(annualParts.contingency),funding_cost:decimalNumber(funding),shortfall_penalty:decimalNumber(penalty),objective:decimalNumber(objective)};
  const annualExact={...(request.api_schema_version === "2.0.0" ? {lane_cost:decimalString(laneAnnual)} : {}),benchmark:decimalString(annualParts.benchmark),desk_spread:decimalString(annualParts.desk_spread),tenor:decimalString(annualParts.tenor),haircut:decimalString(annualParts.haircut),entity_transfer:decimalString(annualParts.entity_transfer),contingency:decimalString(annualParts.contingency),funding_cost:decimalString(funding),shortfall_penalty:decimalString(penalty),objective:decimalString(objective)};
  const horizon=Object.fromEntries(Object.entries(annual).map(([key,n])=>[key,n*value.horizon_days/365])) as unknown as Totals;
  return {...base,status:"COMPLETE" as const,issues:[],sources:reports,annual,annual_exact:annualExact,horizon};
}
