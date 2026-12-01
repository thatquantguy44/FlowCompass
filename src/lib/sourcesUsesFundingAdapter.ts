import Ajv from "ajv";
import { parseUniqueJson } from "@/data/sourcesUses";
import schema from "../../contracts/funding_adapter/funding-ledger-v1.schema.json";
import { canonicalHash } from "./sourcesUsesContract";
import { timestampMicros } from "./sourcesUsesDates";
import { addDecimal, compareDecimal, decimal } from "./sourcesUsesDecimal";
import { preflightProductionShape, type SourceMapPacket, type DataPreflightResult } from "./sourcesUsesDataPreflight";

export const FUNDING_ADAPTER_VERSION = "sxu-fictional-funding-adapter/1" as const;
export interface FundingLedgerPacket {
  schema_version: "sxu-funding-ledger/1"; fictional: true; export_id: string; book_id: string;
  currency: string; amount_unit: string; unit_scale: number;
  as_of: string; effective_at: string; captured_at: string; expires_at: string;
  sources: { id: string; capacity_native: number; cost_bps: number; legal_entity: string }[];
  uses: { id: string; obligation_native: number; legal_entity: string; policy: "hard" | "soft"; priority_tier: number; shortfall_penalty_bps: number }[];
  eligibility: { source_id: string; use_id: string; status: "allowed" | "denied" }[];
  reconciliation: { control_id: string; comparison_ref: string; checked_at: string; status: "RECONCILED" | "CONFLICT" | "MISSING"; population_hash: string; source_count: number; use_count: number; eligibility_count: number; total_capacity_native: number; total_obligation_native: number };
}
export type AdapterCode = "SCHEMA" | "UNIT" | "CLOCK" | "IDENTITY" | "ELIGIBILITY" | "RECONCILIATION" | "MODEL";
export interface AdapterFinding { code: AdapterCode; path: string; message: string }
export interface AdapterReceipt {
  adapter_version: typeof FUNDING_ADAPTER_VERSION; packet_hash: string; population_hash: string;
  configuration_hash: string; context_hash: string; export_id: string; control_id: string; comparison_ref: string;
  as_of: string; currency: string; amount_unit: string; unit_scale: 1;
  origin_authenticated: false; scope: "fictional-internal-consistency";
}
export type FundingAdapterResult =
  | { status: "REJECTED"; findings: AdapterFinding[]; mapped: null; sourceMapPacketText: null; receipt: null }
  | { status: "READY"; findings: AdapterFinding[]; mapped: DataPreflightResult; sourceMapPacketText: string; receipt: AdapterReceipt };
const validate = new Ajv({strict:false,allErrors:true}).compile<FundingLedgerPacket>(schema);
const compare = (a:string,b:string) => a < b ? -1 : a > b ? 1 : 0;

/** Canonical population includes units and every modeled funding/eligibility field. */
export function fundingPopulation(packet: FundingLedgerPacket) {
  return { currency:packet.currency, amount_unit:packet.amount_unit, unit_scale:packet.unit_scale,
    sources:[...packet.sources].sort((a,b)=>compare(a.id,b.id)), uses:[...packet.uses].sort((a,b)=>compare(a.id,b.id)),
    eligibility:[...packet.eligibility].sort((a,b)=>compare(a.source_id,b.source_id)||compare(a.use_id,b.use_id)) };
}

/** Offline fictional adapter. Internal reconciliation never authenticates external origin. */
export async function adaptFundingLedger(text:string): Promise<FundingAdapterResult> {
  const findings: AdapterFinding[] = [];
  const reject = (): FundingAdapterResult => ({status:"REJECTED", findings, mapped:null, sourceMapPacketText:null, receipt:null});
  const add = (code:AdapterCode,path:string,message:string) => findings.push({code,path,message});
  if (new TextEncoder().encode(text).length > 524288) {add("SCHEMA","packet","Packet exceeds 512 KiB.");return reject();}
  let raw:unknown;
  try {raw=parseUniqueJson(text);} catch {add("SCHEMA","packet","Expected JSON with unique keys.");return reject();}
  if (!validate(raw)) {add("SCHEMA",validate.errors?.[0]?.instancePath || "packet","Packet does not match the fictional funding-ledger contract.");return reject();}
  const p = raw;
  if (p.unit_scale !== 1 || p.amount_unit !== p.currency) add("UNIT","amount_unit","Declare individual native currency units and unit_scale 1; no scale or FX conversion is applied.");
  try {
    const asOf=timestampMicros(p.as_of),effective=timestampMicros(p.effective_at),captured=timestampMicros(p.captured_at),expires=timestampMicros(p.expires_at),checked=timestampMicros(p.reconciliation.checked_at);
    if (effective>captured || captured>asOf || expires<=asOf || checked<captured || checked>asOf) add("CLOCK","clocks","Require effective <= captured <= checked <= as-of < expiry.");
  } catch {add("CLOCK","clocks","All clocks must be explicit valid offset timestamps.");}
  const sources=new Set(p.sources.map(row=>row.id)),uses=new Set(p.uses.map(row=>row.id));
  if (sources.size!==p.sources.length || uses.size!==p.uses.length) add("IDENTITY","records","Source and use IDs must be unique within each population.");
  const pairs=new Set(p.eligibility.map(row=>JSON.stringify([row.source_id,row.use_id])));
  if (pairs.size!==p.eligibility.length || pairs.size!==sources.size*uses.size || p.eligibility.some(row=>!sources.has(row.source_id)||!uses.has(row.use_id))) add("ELIGIBILITY","eligibility","Every known source/use pair requires exactly one allowed or denied decision.");
  const population=fundingPopulation(p),populationHash=await canonicalHash(population),control=p.reconciliation;
  const sum = (values:number[]) => values.reduce((a,b)=>addDecimal(a,decimal(b)),decimal(0));
  if (control.status!=="RECONCILED" || control.population_hash!==populationHash || control.source_count!==p.sources.length || control.use_count!==p.uses.length || control.eligibility_count!==p.eligibility.length || compareDecimal(sum(p.sources.map(row=>row.capacity_native)),decimal(control.total_capacity_native))!==0 || compareDecimal(sum(p.uses.map(row=>row.obligation_native)),decimal(control.total_obligation_native))!==0) add("RECONCILIATION","reconciliation","The declared control must reconcile exact population digest, counts and native-unit totals.");
  if (findings.length) return reject();
  const evidence=()=>({origin:`Fictional control ${control.control_id}`,effective_at:p.effective_at,captured_at:p.captured_at,expires_at:p.expires_at,reconciliation:"RECONCILED" as const,provenance:"sim" as const});
  const common={currency:p.currency,asset_class:"Cash",tenor_days:1,minimum_native:null,maximum_native:null,lot_size_native:null,tags:["SIM","FUNDING_ADAPTER"],provenance:"sim" as const};
  const packet:SourceMapPacket = {
    schema_version:"sxu-source-map/1",source_system:"Fictional funding ledger",export_id:p.export_id,exported_at:p.as_of,
    book_id:p.book_id,book_name:"SIM · Funding adapter example",book_description:"Fictional native-unit funding export. Origin unauthenticated.",book_updated_at:p.captured_at,
    currency:p.currency,amount_unit:p.amount_unit,rate_unit:"basis_points_per_year",haircut_unit:"percent",as_of:p.as_of,horizon_days:1,
    sources:population.sources.map(row=>({...common,source_id:row.id,label:row.id,category:"Funding",capacity_native:row.capacity_native,cost_bps:row.cost_bps,legal_entity:row.legal_entity,priority_tier:1,haircut_pct:0,internality:"unclassified",maturity_date:null,counterparty:null,capacity_evidence:evidence(),rate_evidence:evidence()})),
    uses:population.uses.map(row=>({...common,use_id:row.id,label:row.id,category:"Payment",obligation_native:row.obligation_native,bid_bps:0,legal_entity:row.legal_entity,policy:row.policy,priority_tier:row.priority_tier,shortfall_penalty_bps:row.shortfall_penalty_bps,obligation_evidence:evidence()})),
    eligibility:population.eligibility.map(row=>({...row,note:"Explicit fictional funding policy",provenance:"sim",evidence:evidence()})),baseline:null,
  };
  const sourceMapPacketText=JSON.stringify(packet,null,2),mapped=await preflightProductionShape(sourceMapPacketText);
  if (!mapped.valid || !mapped.lineage || !mapped.context) {for (const finding of mapped.findings.filter(row=>row.severity==="error")) add("MODEL",finding.path,finding.message);return reject();}
  return {status:"READY",findings, mapped, sourceMapPacketText,receipt:{adapter_version:FUNDING_ADAPTER_VERSION,packet_hash:await canonicalHash({...p,...population}),population_hash:populationHash,configuration_hash:mapped.lineage.configurationHash,context_hash:await canonicalHash(mapped.context),export_id:p.export_id,control_id:control.control_id,comparison_ref:control.comparison_ref,as_of:p.as_of,currency:p.currency,amount_unit:p.amount_unit,unit_scale:1,origin_authenticated:false,scope:"fictional-internal-consistency"}};
}
