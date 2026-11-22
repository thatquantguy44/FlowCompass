import { canonicalHash, configurationHash } from "./sourcesUsesContract";
import { timestampMicros } from "./sourcesUsesDates";
import { verifyAnalysisResponse, verifyLaneAnalysisResponse, type AnalysisRequest, type LaneAnalysisRequest } from "./sourcesUsesAnalysis";
import { verifiedPlanHash } from "./sourcesUsesPlanHash";

export const REVIEW_HISTORY_KEY="flowcompass.sxu.local-reviews.v1";
export const REVIEW_HISTORY_CAPACITY=100;
export type ReviewDisposition="APPROVE"|"NEEDS_CHANGES"|"REJECT";
export interface ReviewDraft {reviewer:string;disposition:ReviewDisposition;reason:string}
export interface ReviewArtifact {request:AnalysisRequest|LaneAnalysisRequest;result:unknown}
export interface ReviewRecord {
  schema_version:"sxu-plan-review/1";analysis_hash:string;configuration_hash:string;request_hash:string;proposed_plan_hash:string;baseline_hash:string;
  model_version:"sxu-continuous-lp/1"|"sxu-continuous-lp/2";currency:string;as_of:string;horizon_days:number;source_mode:"USER_INPUT"|"SIM"|"MIXED";evidence_summary:string;
  reviewer_claim:string;reviewed_at:string;identity_authenticated:false;clock_authenticated:false;disposition:ReviewDisposition;reason:string;previous_hash:string|null;record_hash:string;
}
export interface ReviewStorage {getItem(key:string):string|null;setItem(key:string,value:string):void}
type ReviewLock=<T>(callback:()=>Promise<T>)=>Promise<T>;
const hashPattern=/^[a-f0-9]{64}$/;
const compare=(a:string,b:string)=>a<b?-1:a>b?1:0;
function text(value:unknown,max:number):string {
  if(typeof value!=="string"||!value.trim()||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))throw new Error("Reviewer and reason are required and must be valid text.");
  return value.trim();
}
function shape(value:unknown,keys:string[]) {if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).length!==keys.length||keys.some(key=>!Object.hasOwn(value,key)))throw new Error("Local review history is invalid.");}
function hash(value:unknown):value is string{return typeof value==="string"&&hashPattern.test(value);}
function validateRecord(r:ReviewRecord) {
  shape(r,["schema_version","analysis_hash","configuration_hash","request_hash","proposed_plan_hash","baseline_hash","model_version","currency","as_of","horizon_days","source_mode","evidence_summary","reviewer_claim","reviewed_at","identity_authenticated","clock_authenticated","disposition","reason","previous_hash","record_hash"]);
  if(r.schema_version!=="sxu-plan-review/1"||!["sxu-continuous-lp/1","sxu-continuous-lp/2"].includes(r.model_version)||![r.analysis_hash,r.configuration_hash,r.request_hash,r.proposed_plan_hash,r.baseline_hash,r.record_hash].every(hash)||(r.previous_hash!==null&&!hash(r.previous_hash))||typeof r.currency!=="string"||!/^[A-Z]{3}$/.test(r.currency)||!Number.isInteger(r.horizon_days)||r.horizon_days<1||r.horizon_days>3650||!["USER_INPUT","SIM","MIXED"].includes(r.source_mode)||!["ALL_REPORTED_ORIGIN_UNVERIFIED","INCOMPLETE_OR_CONFLICTING"].includes(r.evidence_summary)||r.identity_authenticated!==false||r.clock_authenticated!==false||!["APPROVE","NEEDS_CHANGES","REJECT"].includes(r.disposition))throw new Error("Local review history is invalid.");
  if(r.disposition==="APPROVE"&&(r.source_mode!=="USER_INPUT"||r.evidence_summary!=="ALL_REPORTED_ORIGIN_UNVERIFIED"))throw new Error("Local review history is invalid.");
  if(text(r.reviewer_claim,128)!==r.reviewer_claim||text(r.reason,2000)!==r.reason)throw new Error("Local review history is invalid.");
  if(typeof r.reviewed_at!=="string"||typeof r.as_of!=="string")throw new Error("Local review history is invalid.");
  if(timestampMicros(r.as_of)>timestampMicros(r.reviewed_at))throw new Error("Local review history is invalid.");
}

/** Build a self-asserted review of a checked comparison; no identity is inferred. */
export async function buildReview(artifact:ReviewArtifact,draft:ReviewDraft,now:Date,previousHash:string|null):Promise<ReviewRecord> {
  const reviewer=text(draft.reviewer,128),reason=text(draft.reason,2000);
  if(!["APPROVE","NEEDS_CHANGES","REJECT"].includes(draft.disposition)||!Number.isFinite(now.getTime())||(previousHash!==null&&!hash(previousHash)))throw new Error("Invalid review disposition, timestamp or predecessor.");
  const request=artifact.request;
  const checked=request.api_schema_version === "sxu-analysis/2" ? await verifyLaneAnalysisResponse(request,artifact.result) : await verifyAnalysisResponse(request,artifact.result);
  if(request.api_schema_version === "sxu-analysis/1" && await configurationHash(request.solve_request.configuration)!==request.solve_request.configuration_hash)throw new Error("Configuration hash mismatch.");
  if(!checked.solve.verified||checked.analysis.comparison.status!=="COMPARABLE"||!request.context.baseline)throw new Error("A verified plan and comparable current baseline are required for review.");
  const reviewedAt=now.toISOString(),reviewedMicros=timestampMicros(reviewedAt);
  if(timestampMicros(checked.analysis.as_of)>reviewedMicros)throw new Error("The analysis as-of is after the review time.");
  if(draft.disposition==="APPROVE"&&(checked.analysis.evidence_summary!=="ALL_REPORTED_ORIGIN_UNVERIFIED"||checked.analysis.contains_sim||checked.analysis.evidence.some(row=>!row.evidence?.expires_at||timestampMicros(row.evidence.expires_at)<=reviewedMicros)))throw new Error("Approval requires non-SIM evidence with a known, unexpired expiry; source origin remains unverified.");
  const baseline=request.context.baseline;
  const baselineHash=await canonicalHash({...baseline,flows:[...baseline.flows].sort((a,b)=>compare(a.source_id,b.source_id)||compare(a.use_id,b.use_id))});
  const core={schema_version:"sxu-plan-review/1" as const,analysis_hash:checked.analysis.analysis_hash,configuration_hash:checked.solve.configuration_hash,request_hash:checked.solve.request_hash,proposed_plan_hash:await verifiedPlanHash(checked.solve),baseline_hash:baselineHash,model_version:checked.solve.model_version,currency:checked.solve.currency,as_of:checked.analysis.as_of,horizon_days:checked.analysis.horizon_days,source_mode:checked.analysis.contains_sim&&checked.solve.source_mode==="USER_INPUT"?"MIXED" as const:checked.solve.source_mode,evidence_summary:checked.analysis.evidence_summary,reviewer_claim:reviewer,reviewed_at:reviewedAt,identity_authenticated:false as const,clock_authenticated:false as const,disposition:draft.disposition,reason,previous_hash:previousHash};
  return {...core,record_hash:await canonicalHash(core)};
}

/** Reject a malformed chain; hashes are not signatures and cannot authenticate edits. */
export async function readReviews(storage:ReviewStorage):Promise<ReviewRecord[]> {
  try{
    const raw=storage.getItem(REVIEW_HISTORY_KEY);if(raw===null)return [];
    if(raw.length>1_000_000)throw new Error();
    const value:unknown=JSON.parse(raw);shape(value,["schema_version","records"]);
    const history=value as {schema_version:unknown;records:unknown};
    if(history.schema_version!=="sxu-local-review-history/1"||!Array.isArray(history.records)||history.records.length>REVIEW_HISTORY_CAPACITY)throw new Error();
    let previous:string|null=null;const records:ReviewRecord[]=[];
    for(const rawRecord of history.records){const record=rawRecord as ReviewRecord;validateRecord(record);const {record_hash,...core}=record;if(record.previous_hash!==previous||await canonicalHash(core)!==record_hash)throw new Error();records.push(record);previous=record_hash;}
    return records;
  }catch{throw new Error("Local review history is invalid or unavailable; no records were loaded.");}
}

/** The caller supplies an exclusive browser lock; no silent truncation or repair. */
export async function appendReview(artifact:ReviewArtifact,draft:ReviewDraft,now:Date,storage:ReviewStorage,withLock:ReviewLock,isCurrent:()=>boolean=()=>true):Promise<ReviewRecord> {
  return withLock(async()=>{
    const records=await readReviews(storage);if(records.length>=REVIEW_HISTORY_CAPACITY)throw new Error("Local review history is full; export it before starting a new archive.");
    if(!isCurrent())throw new Error("The funding input changed before review was saved.");
    const record=await buildReview(artifact,draft,now,records.at(-1)?.record_hash??null);
    if(!isCurrent())throw new Error("The funding input changed before review was saved.");
    storage.setItem(REVIEW_HISTORY_KEY,JSON.stringify({schema_version:"sxu-local-review-history/1",records:[...records,record]}));
    return record;
  });
}
