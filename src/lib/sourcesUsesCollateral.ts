import { assertSolveRequestShape, canonicalHash, configurationHash, type SolveRequest } from "./sourcesUsesContract";
import { timestampMicros } from "./sourcesUsesDates";
import { verifySolveResponse } from "./sourcesUsesSolver";
import { verifyLaneSolveResponse, type LaneSolveRequest } from "./sourcesUsesLaneCost";
import { verifiedPlanHash } from "./sourcesUsesPlanHash";
import { addDecimal, compareDecimal, decimal, decimalNumber, decimalString, multiplyDecimal, subtractDecimal, type Decimal } from "./sourcesUsesDecimal";

type Origin = "user_input" | "warehouse" | "provider" | "sim";
type Authority = "ALLOWED" | "DENIED" | "UNKNOWN";
type System = "COLL" | "IBAL" | "SXU" | "OTHER";
export interface CollateralEvidence { origin: string | null; effective_at: string | null; captured_at: string | null; expires_at: string | null; provenance: Origin; reconciliation: "RECONCILED" | "UNRECONCILED" | "CONFLICT" | "MISSING" }
export interface CollateralInput {
  schema_version: "sxu-collateral/1" | "sxu-collateral/2"; configuration_hash: string; request_hash: string; snapshot_id: string; as_of: string; currency: string; commitments_complete: boolean;
  inventory_evidence: CollateralEvidence; commitments_evidence: CollateralEvidence;
  lots: { resource_id: string; legal_entity: string; currency: string; market_value: number; aliases: {system: System; external_id: string}[]; evidence: CollateralEvidence }[];
  commitments: { claim_id: string; resource_id: string; system: System; market_value: number; evidence: CollateralEvidence }[];
  backed_sources: string[];
  assignments: {assignment_id: string; resource_id: string; source_id: string; market_value: number; haircut_pct: number; eligibility: Authority; reuse: Authority; delivery: Authority; evidence: CollateralEvidence}[];
}
interface LotAssessment {resource_id: string; market_value: number; committed: number; assigned: number; remaining: number; committed_exact: string; assigned_exact: string; remaining_exact: string}
interface SourceAssessment {source_id: string; nominal_draw: number; nominal_draw_exact: string; collateral_value: number; funding_support: number; shortfall: number; collateral_value_exact: string; funding_support_exact: string; shortfall_exact: string}
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const byId = <T>(items: T[], id: (v: T) => string) => [...items].sort((a,b) => compare(id(a),id(b)));
const validSystem = (value: unknown) => typeof value === "string" && ["COLL", "IBAL", "SXU", "OTHER"].includes(value);
function shape(value: unknown, keys: readonly string[]) {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).length !== keys.length || keys.some(key => !Object.hasOwn(value,key))) throw new Error("Unexpected or missing collateral field.");
}
function identifier(value: unknown) {
  if (typeof value !== "string" || !/^[\x21-\x7e]{1,128}$/.test(value)) throw new Error("Invalid collateral identifier.");
}
function amount(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1e12) throw new Error("Invalid collateral value.");
}
function stamp(value: unknown): bigint | null {
  if (value === null) return null;
  if (typeof value !== "string") throw new Error("Invalid collateral evidence timestamp.");
  return timestampMicros(value);
}
function evidenceIssues(evidence: CollateralEvidence, asOf: bigint, label: string): string[] {
  shape(evidence,["origin","effective_at","captured_at","expires_at","provenance","reconciliation"]);
  if (evidence.origin !== null && (typeof evidence.origin !== "string" || evidence.origin.length > 256)) throw new Error("Invalid collateral evidence origin.");
  if (!["user_input","warehouse","provider","sim"].includes(evidence.provenance) || !["RECONCILED","UNRECONCILED","CONFLICT","MISSING"].includes(evidence.reconciliation)) throw new Error("Invalid collateral evidence status.");
  const effective=stamp(evidence.effective_at), captured=stamp(evidence.captured_at), expires=stamp(evidence.expires_at);
  const issues:string[]=[];
  if (!evidence.origin?.trim() || effective===null || captured===null) issues.push(`${label}: evidence missing`);
  if ((effective!==null && effective>asOf) || (captured!==null && captured>asOf)) issues.push(`${label}: evidence after as-of`);
  if (expires === null) issues.push(`${label}: evidence expiry unknown`);
  if (expires!==null && expires<=asOf) issues.push(`${label}: evidence expired`);
  if (effective!==null && expires!==null && expires<effective) issues.push(`${label}: conflicting dates`);
  if (evidence.reconciliation!=="RECONCILED") issues.push(`${label}: ${evidence.reconciliation.toLowerCase()}`);
  return issues;
}

/** Assess only the supplied common snapshot; this never reserves assets. */
export async function assessCollateral(request:SolveRequest | LaneSolveRequest,inputResult:unknown,value:CollateralInput) {
  if (request.api_schema_version!=="1.0.0" && request.api_schema_version!=="2.0.0" || request.api_schema_version==="1.0.0" && Object.hasOwn(request,"lane_costs")) throw new Error("Unsupported or mismatched collateral request version.");
  if (request.api_schema_version==="1.0.0") assertSolveRequestShape(request);
  const result=request.api_schema_version==="2.0.0" ? await verifyLaneSolveResponse(request,inputResult) : await verifySolveResponse(request,inputResult);
  if (!result.verified || result.status!=="optimal") throw new Error("A verified allocation is required for collateral analysis.");
  if (request.api_schema_version==="1.0.0" && await configurationHash(request.configuration)!==request.configuration_hash) throw new Error("Configuration hash mismatch.");
  shape(value,["schema_version","configuration_hash","request_hash","snapshot_id","as_of","currency","commitments_complete","inventory_evidence","commitments_evidence","lots","commitments","backed_sources","assignments"]);
  if (value.schema_version!==(request.api_schema_version==="2.0.0" ? "sxu-collateral/2" : "sxu-collateral/1") || value.configuration_hash!==request.configuration_hash || value.request_hash!==result.request_hash || value.currency!==request.currency || typeof value.commitments_complete!=="boolean") throw new Error("Collateral snapshot does not match this solve.");
  identifier(value.snapshot_id);
  const asOf=stamp(value.as_of); if (asOf===null) throw new Error("An explicit as-of is required.");
  if (!Array.isArray(value.lots) || value.lots.length>2000 || !Array.isArray(value.commitments) || value.commitments.length>4000 || !Array.isArray(value.assignments) || value.assignments.length>4000 || !Array.isArray(value.backed_sources) || !value.backed_sources.length || value.backed_sources.length>50) throw new Error("Invalid collateral snapshot size or scope.");
  const sources=new Map(request.configuration.sources.map(s=>[s.id,s])), backed=new Set(value.backed_sources);
  if (backed.size!==value.backed_sources.length || [...backed].some(id=>!sources.has(id))) throw new Error("Duplicate or unknown backed source.");
  const issues=[...evidenceIssues(value.inventory_evidence,asOf,"Inventory"),...evidenceIssues(value.commitments_evidence,asOf,"Commitments")];
  if (!value.commitments_complete) issues.push("Commitment coverage is incomplete.");
  const lots=new Map<string,CollateralInput["lots"][number]>(),aliases=new Set<string>();
  for (const lot of value.lots) {
    shape(lot,["resource_id","legal_entity","currency","market_value","aliases","evidence"]);identifier(lot.resource_id);if(typeof lot.legal_entity!=="string" || !lot.legal_entity.trim() || lot.legal_entity.length>256)throw new Error("Invalid collateral legal entity.");amount(lot.market_value);
    if (lot.currency!==request.currency) throw new Error("Collateral currency does not match the book.");
    if (lots.has(lot.resource_id)) throw new Error("Duplicate resource ID.");
    if (!Array.isArray(lot.aliases) || lot.aliases.length>20) throw new Error("Invalid resource aliases.");
    if (!lot.aliases.length) issues.push(`Lot ${lot.resource_id}: identity mapping missing`);
    for(const alias of lot.aliases) {
      shape(alias,["system","external_id"]);if(!validSystem(alias.system))throw new Error("Invalid alias system.");identifier(alias.external_id);
      const key=JSON.stringify([alias.system,alias.external_id]);if(aliases.has(key))throw new Error("Duplicate resource alias.");aliases.add(key);
    }
    issues.push(...evidenceIssues(lot.evidence,asOf,`Lot ${lot.resource_id}`));lots.set(lot.resource_id,lot);
  }
  const zero=decimal(0),hundred=decimal(100);
  const claims=new Set<string>(),committed=new Map<string,Decimal>();
  for(const claim of byId(value.commitments,c=>c.claim_id)) {
    shape(claim,["claim_id","resource_id","system","market_value","evidence"]);identifier(claim.claim_id);identifier(claim.resource_id);amount(claim.market_value);
    if (!validSystem(claim.system) || !lots.has(claim.resource_id)) throw new Error("Unknown commitment resource or system.");
    const lotAliases=lots.get(claim.resource_id)!.aliases;
    if (lotAliases.length && !lotAliases.some(alias=>alias.system===claim.system)) throw new Error("Missing source-system identity mapping for commitment.");
    if(claims.has(claim.claim_id))throw new Error("Duplicate commitment claim.");claims.add(claim.claim_id);
    issues.push(...evidenceIssues(claim.evidence,asOf,`Claim ${claim.claim_id}`));committed.set(claim.resource_id,addDecimal(committed.get(claim.resource_id)??zero,decimal(claim.market_value)));
  }
  const assignmentIds=new Set<string>(),assigned=new Map<string,Decimal>(), support=new Map<string,{value:Decimal;support:Decimal}>();
  for(const row of byId(value.assignments,a=>a.assignment_id)) {
    shape(row,["assignment_id","resource_id","source_id","market_value","haircut_pct","eligibility","reuse","delivery","evidence"]);identifier(row.assignment_id);identifier(row.resource_id);identifier(row.source_id);amount(row.market_value);
    if(typeof row.haircut_pct!=="number" || !Number.isFinite(row.haircut_pct) || row.haircut_pct<0 || row.haircut_pct>100)throw new Error("Invalid repo haircut.");
    if(assignmentIds.has(row.assignment_id))throw new Error("Duplicate collateral assignment.");assignmentIds.add(row.assignment_id);
    const lot=lots.get(row.resource_id),source=sources.get(row.source_id);
    if(!lot || !source || !backed.has(row.source_id))throw new Error("Unknown collateral lot or backed source.");
    if(lot.legal_entity!==source.legal_entity)throw new Error("Collateral and funding source legal entities do not match.");
    for(const decision of [row.eligibility,row.reuse,row.delivery]) {
      if(!["ALLOWED","DENIED","UNKNOWN"].includes(decision))throw new Error("Invalid collateral authority.");
      if(row.market_value>0 && decision==="DENIED")throw new Error("Denied collateral authority.");
      if(row.market_value>0 && decision==="UNKNOWN")issues.push(`Assignment ${row.assignment_id}: authority unknown`);
    }
    issues.push(...evidenceIssues(row.evidence,asOf,`Assignment ${row.assignment_id}`));
    const valueDecimal=decimal(row.market_value);
    assigned.set(row.resource_id,addDecimal(assigned.get(row.resource_id)??zero,valueDecimal));
    const current=support.get(row.source_id)??{value:zero,support:zero};
    const haircutFactor=subtractDecimal(hundred,decimal(row.haircut_pct));
    const contribution=multiplyDecimal(valueDecimal,{...haircutFactor,exponent:haircutFactor.exponent-2});
    support.set(row.source_id,{value:addDecimal(current.value,valueDecimal),support:addDecimal(current.support,contribution)});
  }
  const planHash=await verifiedPlanHash(result);
  const normalized={...value,lots:byId(value.lots,l=>l.resource_id).map(l=>({...l,aliases:byId(l.aliases,a=>JSON.stringify([a.system,a.external_id]))})),commitments:byId(value.commitments,c=>c.claim_id),backed_sources:[...value.backed_sources].sort(compare),assignments:byId(value.assignments,a=>a.assignment_id)};
  const assessmentHash=await canonicalHash({plan_hash:planHash,snapshot:normalized});
  const containsSim=result.source_mode!=="USER_INPUT" || [value.inventory_evidence,value.commitments_evidence,...value.lots.map(l=>l.evidence),...value.commitments.map(c=>c.evidence),...value.assignments.map(a=>a.evidence)].some(e=>e.provenance==="sim");
  for(const lot of lots.values()) if(compareDecimal(addDecimal(committed.get(lot.resource_id)??zero,assigned.get(lot.resource_id)??zero),decimal(lot.market_value))>0)throw new Error(`Lot ${lot.resource_id} is overcommitted.`);
  if(issues.length)return {assessment_hash:assessmentHash,plan_hash:planHash,status:"INCOMPLETE" as const,origin_authenticated:false,reservation_made:false,contains_sim:containsSim,issues,lots:[] as LotAssessment[],sources:[] as SourceAssessment[]};
  const assessedLots=byId([...lots.values()],l=>l.resource_id).map(l=>{
    const used=committed.get(l.resource_id)??zero,proposed=assigned.get(l.resource_id)??zero,remaining=subtractDecimal(subtractDecimal(decimal(l.market_value),used),proposed);
    return {resource_id:l.resource_id,market_value:l.market_value,committed:decimalNumber(used),assigned:decimalNumber(proposed),remaining:decimalNumber(remaining),committed_exact:decimalString(used),assigned_exact:decimalString(proposed),remaining_exact:decimalString(remaining)};
  });
  const assessedSources=[...backed].sort(compare).map(id=>{
    const draw=result.flows.filter(flow=>flow.source_id===id).reduce((sum,flow)=>addDecimal(sum,decimal(flow.nominal)),zero);
    const nominal=decimalNumber(draw),values=support.get(id)??{value:zero,support:zero},difference=subtractDecimal(draw,values.support),shortfall=compareDecimal(difference,zero)>0?difference:zero;
    return {source_id:id,nominal_draw:nominal,nominal_draw_exact:decimalString(draw),collateral_value:decimalNumber(values.value),funding_support:decimalNumber(values.support),shortfall:decimalNumber(shortfall),collateral_value_exact:decimalString(values.value),funding_support_exact:decimalString(values.support),shortfall_exact:decimalString(shortfall)};
  });
  const positiveDraw=assessedSources.some(s=>s.nominal_draw>0),supported=assessedSources.every(s=>s.shortfall_exact==="0");
  return {assessment_hash:assessmentHash,plan_hash:planHash,status:!positiveDraw?"NO_DRAW" as const:supported?"SUPPORTED" as const:"UNDERCOLLATERALIZED" as const,origin_authenticated:false,reservation_made:false,contains_sim:containsSim,issues,lots:assessedLots,sources:assessedSources};
}
