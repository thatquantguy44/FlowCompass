import Ajv from "ajv";
import { parseUniqueJson, validateConfiguration, type ConfigurableSource, type ConfigurableUse, type RecordProvenance, type SourcesUsesConfiguration } from "@/data/sourcesUses";
import sourceMapSchema from "../../contracts/sources_uses/source-map-v1.schema.json";
import { assertAnalysisContext, type AnalysisContext, type SourceEvidence } from "./sourcesUsesAnalysis";
import { workspaceRequest } from "./sourcesUsesClient";
import { timestampMicros, validDay } from "./sourcesUsesDates";

export const SOURCE_MAP_VERSION = "sxu-source-map/1" as const;
export interface PreflightFinding { severity: "error" | "warning"; path: string; message: string }
export interface DataPreflightLineage {
  sourceSystem: string;
  exportId: string;
  exportedAt: string;
  sourceBookId: string;
  configurationHash: string;
  originAuthenticated: false;
  containsSim: boolean;
}
export interface DataPreflightSummary {
  sources: number;
  uses: number;
  currency: string;
  amountUnit: string;
  asOf: string;
  baselinePresent: boolean;
}
export interface DataPreflightResult {
  status: "READY" | "BLOCKED";
  valid: boolean;
  configuration: SourcesUsesConfiguration | null;
  context: AnalysisContext | null;
  lineage: DataPreflightLineage | null;
  findings: PreflightFinding[];
  summary: DataPreflightSummary | null;
}

interface SourceSystemSource {
  source_id: string; label: string; category: string; capacity_native: number; cost_bps: number;
  currency: string; legal_entity: string; asset_class: string; tenor_days: number | null;
  priority_tier: number; minimum_native: number | null; maximum_native: number | null;
  lot_size_native: number | null; haircut_pct: number; internality: ConfigurableSource["internality"];
  tags: string[]; provenance: RecordProvenance; maturity_date: string | null; counterparty: string | null;
  capacity_evidence: SourceEvidence | null; rate_evidence: SourceEvidence | null;
}
interface SourceSystemUse {
  use_id: string; label: string; category: string; obligation_native: number; bid_bps: number;
  currency: string; legal_entity: string; asset_class: string; tenor_days: number | null;
  priority_tier: number; minimum_native: number | null; maximum_native: number | null;
  lot_size_native: number | null; policy: ConfigurableUse["policy"]; shortfall_penalty_bps: number;
  tags: string[]; provenance: RecordProvenance; obligation_evidence: SourceEvidence | null;
}
interface SourceSystemEligibility {
  source_id: string; use_id: string; status: "allowed" | "denied";
  note: string; provenance: RecordProvenance; evidence: SourceEvidence | null;
}
interface SourceSystemBaseline {
  configuration_hash: string; as_of: string; currency: string; amount_unit: string;
  flows: { source_id: string; use_id: string; nominal_native: number }[];
  movement_cost_bps: number | null;
}
export interface SourceMapPacket {
  schema_version: typeof SOURCE_MAP_VERSION;
  source_system: string; export_id: string; exported_at: string;
  book_id: string; book_name: string; book_description: string; book_updated_at: string;
  currency: string; amount_unit: string; rate_unit: "basis_points_per_year";
  haircut_unit: "percent"; as_of: string; horizon_days: number;
  sources: SourceSystemSource[]; uses: SourceSystemUse[];
  eligibility: SourceSystemEligibility[]; baseline: SourceSystemBaseline | null;
}

const validatePacket = new Ajv({ strict: false, allErrors: true }).compile<SourceMapPacket>(sourceMapSchema);
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const pairKey = (source: string, use: string) => JSON.stringify([source, use]);
const hasErrors = (findings: PreflightFinding[]) => findings.some(item => item.severity === "error");

/** Map one offline export into the existing model/evidence contracts. READY is structural, not approval. */
export async function preflightProductionShape(text: string): Promise<DataPreflightResult> {
  const findings: PreflightFinding[] = [];
  const add = (severity: PreflightFinding["severity"], path: string, message: string) => findings.push({ severity, path, message });
  const blocked = (): DataPreflightResult => ({ status: "BLOCKED", valid: false, configuration: null, context: null, lineage: null, findings, summary: null });
  if (new TextEncoder().encode(text).length > 524288) {
    add("error", "packet", "Source mapping file exceeds the 512 KiB service request limit.");
    return blocked();
  }
  let raw: unknown;
  try { raw = parseUniqueJson(text); }
  catch (cause) { add("error", "packet", cause instanceof Error ? cause.message : "Invalid JSON."); return blocked(); }
  if (!validatePacket(raw)) {
    for (const issue of validatePacket.errors ?? []) {
      const path = issue.instancePath.replace(/\/(\d+)(?=\/|$)/g, "[$1]").replace(/\//g, ".").replace(/^\./, "") || "packet";
      add("error", issue.keyword === "additionalProperties" ? `${path === "packet" ? "" : `${path}.`}${String(issue.params.additionalProperty)}` : path, issue.message ?? "Invalid source mapping field.");
    }
    return blocked();
  }
  const packet = raw;
  if (packet.amount_unit !== packet.currency) add("error", "amount_unit", "Amounts must be declared in native units of the run currency; no FX or scale conversion is applied.");
  const stamp = (value: string, path: string): bigint | null => {
    try { return timestampMicros(value); }
    catch { add("error", path, "Invalid timestamp or offset."); return null; }
  };
  const asOf = stamp(packet.as_of, "as_of");
  const exported = stamp(packet.exported_at, "exported_at");
  const updated = stamp(packet.book_updated_at, "book_updated_at");
  if (exported !== null && updated !== null && updated > exported) add("error", "book_updated_at", "Book update time is after the stated export time.");
  const evidence = (item: SourceEvidence | null, path: string) => {
    if (item === null) { add("warning", path, "No dated evidence was supplied; origin and freshness are unavailable."); return; }
    const effective = item.effective_at === null ? null : stamp(item.effective_at, `${path}.effective_at`);
    const captured = item.captured_at === null ? null : stamp(item.captured_at, `${path}.captured_at`);
    const expires = item.expires_at === null ? null : stamp(item.expires_at, `${path}.expires_at`);
    if (item.reconciliation !== "MISSING" && (item.origin === null || effective === null || captured === null)) add("error", path, "A non-missing evidence claim requires origin, effective and captured times.");
    if (effective !== null && expires !== null && expires <= effective) add("error", `${path}.expires_at`, "Expiry must follow effective time.");
    if (exported !== null && captured !== null && captured > exported) add("error", `${path}.captured_at`, "Evidence capture is after the stated export time.");
    if (asOf !== null && effective !== null && effective > asOf) add("error", path, "Evidence is future effective at the selected as-of.");
    if (asOf !== null && captured !== null && captured > asOf) add("error", path, "Evidence was captured after the selected as-of.");
    if (asOf !== null && expires !== null && expires <= asOf) add("error", path, "Evidence is expired at the selected as-of.");
    if (item.reconciliation === "CONFLICT") add("error", path, "Evidence declares a conflict.");
    else if (item.reconciliation !== "RECONCILED") add("warning", path, "Evidence is not declared reconciled.");
    if (item.expires_at === null) add("warning", `${path}.expires_at`, "No expiry was supplied; freshness cannot be established.");
  };
  // Diagnose uploaded row indices before sorting the normalized output.
  const sourceRows = packet.sources, useRows = packet.uses, ruleRows = packet.eligibility;
  const sourceIds = new Set<string>(), useIds = new Set<string>(), ruleIds = new Set<string>();
  for (const [index, row] of sourceRows.entries()) {
    if (sourceIds.has(row.source_id)) add("error", `sources[${index}].source_id`, "Duplicate source ID.");
    sourceIds.add(row.source_id);
    if (row.currency !== packet.currency) add("error", `sources[${index}].currency`, "Source currency differs from the run currency.");
    if ((row.minimum_native ?? 0) > 0 || (row.lot_size_native ?? 0) > 0) add("error", `sources[${index}]`, "Positive minimum tickets and lot sizes require a separate MIP capability.");
    if (row.maturity_date !== null && !validDay(row.maturity_date)) add("error", `sources[${index}].maturity_date`, "Invalid maturity date.");
    evidence(row.capacity_evidence, `sources[${index}].capacity_evidence`);
    evidence(row.rate_evidence, `sources[${index}].rate_evidence`);
  }
  for (const [index, row] of useRows.entries()) {
    if (useIds.has(row.use_id)) add("error", `uses[${index}].use_id`, "Duplicate use ID.");
    useIds.add(row.use_id);
    if (row.currency !== packet.currency) add("error", `uses[${index}].currency`, "Use currency differs from the run currency.");
    if ((row.minimum_native ?? 0) > 0 || (row.lot_size_native ?? 0) > 0) add("error", `uses[${index}]`, "Positive minimum tickets and lot sizes require a separate MIP capability.");
    if (row.obligation_native > 0 && row.obligation_native < 1e-6) add("error", `uses[${index}].obligation_native`, "Positive demand is below the supported 1e-6 native-unit minimum.");
    evidence(row.obligation_evidence, `uses[${index}].obligation_evidence`);
  }
  for (const [index, row] of ruleRows.entries()) {
    const key = pairKey(row.source_id, row.use_id);
    if (ruleIds.has(key)) add("error", `eligibility[${index}]`, "Duplicate eligibility pair.");
    ruleIds.add(key);
    if (!sourceIds.has(row.source_id) || !useIds.has(row.use_id)) add("error", `eligibility[${index}]`, "Eligibility references an unknown source or use.");
    evidence(row.evidence, `eligibility[${index}].evidence`);
  }
  for (const source of sourceRows) for (const use of useRows) {
    if (!ruleIds.has(pairKey(source.source_id, use.use_id))) add("error", `eligibility[${source.source_id},${use.use_id}]`, "Every source/use pair needs an explicit allowed or denied decision.");
  }
  if (hasErrors(findings)) return blocked();
  const sources = [...sourceRows].sort((a, b) => compare(a.source_id, b.source_id));
  const uses = [...useRows].sort((a, b) => compare(a.use_id, b.use_id));
  const rules = [...ruleRows].sort((a, b) => compare(a.source_id, b.source_id) || compare(a.use_id, b.use_id));

  const configuration: SourcesUsesConfiguration = {
    schemaVersion: 1, id: packet.book_id, name: packet.book_name, description: packet.book_description, updatedAt: packet.book_updated_at,
    sources: sources.map(row => ({ id: row.source_id, label: row.label, category: row.category, amount: row.capacity_native, costBps: row.cost_bps,
      currency: row.currency, legalEntity: row.legal_entity, assetClass: row.asset_class, tenorDays: row.tenor_days,
      priorityTier: row.priority_tier, minimum: row.minimum_native, maximum: row.maximum_native, lotSize: row.lot_size_native,
      haircutPct: row.haircut_pct, internality: row.internality, tags: row.tags, provenance: row.provenance })),
    uses: uses.map(row => ({ id: row.use_id, label: row.label, category: row.category, amount: row.obligation_native, bidBps: row.bid_bps,
      currency: row.currency, legalEntity: row.legal_entity, assetClass: row.asset_class, tenorDays: row.tenor_days,
      priorityTier: row.priority_tier, minimum: row.minimum_native, maximum: row.maximum_native, lotSize: row.lot_size_native,
      policy: row.policy, shortfallPenaltyBps: row.shortfall_penalty_bps, tags: row.tags, provenance: row.provenance })),
    compatibility: rules.map(row => ({ sourceId: row.source_id, useId: row.use_id, status: row.status, note: row.note, provenance: row.provenance })),
  };
  for (const issue of validateConfiguration(configuration)) add("error", issue.path, issue.message);
  if (hasErrors(findings)) return blocked();
  let request: Awaited<ReturnType<typeof workspaceRequest>>;
  try { request = await workspaceRequest(configuration, true); }
  catch (cause) { add("error", "configuration", cause instanceof Error ? cause.message : "Book is unsupported by the continuous LP."); return blocked(); }
  const baseline = packet.baseline;
  if (baseline) {
    if (baseline.configuration_hash !== request.configuration_hash) add("error", "baseline.configuration_hash", "Current plan belongs to a different configuration hash.");
    if (baseline.as_of !== packet.as_of) add("error", "baseline.as_of", "Current-plan as-of must exactly match the analysis as-of.");
    if (baseline.currency !== packet.currency || baseline.amount_unit !== packet.currency) add("error", "baseline.currency", "Current-plan currency and native unit must match the run.");
    stamp(baseline.as_of, "baseline.as_of");
    const flowIds = new Set<string>();
    for (const [index, flow] of baseline.flows.entries()) {
      const key = pairKey(flow.source_id, flow.use_id);
      if (flowIds.has(key)) add("error", `baseline.flows[${index}]`, "Duplicate current-plan flow.");
      flowIds.add(key);
      if (!sourceIds.has(flow.source_id) || !useIds.has(flow.use_id)) add("error", `baseline.flows[${index}]`, "Current-plan flow references an unknown source or use.");
      if (rules.find(rule => pairKey(rule.source_id, rule.use_id) === key)?.status !== "allowed") add("error", `baseline.flows[${index}]`, "Current-plan flow lacks an explicitly allowed pair.");
    }
    if (baseline.movement_cost_bps === null) add("warning", "baseline.movement_cost_bps", "No movement fee was supplied; net savings will be unavailable.");
    add("warning", "baseline", "Current plan is declared only; comparability awaits a verified solve and existing analysis checks.");
  } else add("warning", "baseline", "No current plan was supplied; savings comparison is unavailable.");
  if (hasErrors(findings)) return blocked();
  const context: AnalysisContext = {
    schema_version: "sxu-context/1", configuration_hash: request.configuration_hash, as_of: packet.as_of, horizon_days: packet.horizon_days,
    sources: sources.map(row => ({ source_id: row.source_id, capacity: row.capacity_evidence, rate: row.rate_evidence, maturity_date: row.maturity_date, counterparty: row.counterparty })),
    uses: uses.map(row => ({ use_id: row.use_id, obligation: row.obligation_evidence })),
    compatibility: rules.map(row => ({ source_id: row.source_id, use_id: row.use_id, evidence: row.evidence })),
    baseline: baseline ? { configuration_hash: baseline.configuration_hash, as_of: baseline.as_of, currency: baseline.currency,
      flows: [...baseline.flows].sort((a, b) => compare(a.source_id, b.source_id) || compare(a.use_id, b.use_id))
        .map(flow => ({ source_id: flow.source_id, use_id: flow.use_id, nominal: flow.nominal_native })), movement_cost_bps: baseline.movement_cost_bps } : null,
  };
  try { assertAnalysisContext(request, context); }
  catch (cause) { add("error", "context", cause instanceof Error ? cause.message : "Evidence context is invalid."); return blocked(); }
  const analysisBody = JSON.stringify({ api_schema_version: "sxu-analysis/1", solve_request: request, context });
  if (new TextEncoder().encode(analysisBody).length > 524288) {
    add("error", "context", "Mapped analysis request exceeds the 512 KiB service request limit.");
    return blocked();
  }
  const containsSim = [...sources, ...uses, ...rules].some(row => row.provenance === "sim") ||
    [...sources.flatMap(row => [row.capacity_evidence, row.rate_evidence]), ...uses.map(row => row.obligation_evidence), ...rules.map(row => row.evidence)]
      .some(item => item?.provenance === "sim");
  return {
    status: "READY", valid: true, configuration, context,
    lineage: { sourceSystem: packet.source_system, exportId: packet.export_id, exportedAt: packet.exported_at,
      sourceBookId: packet.book_id,
      configurationHash: request.configuration_hash, originAuthenticated: false, containsSim },
    findings,
    summary: { sources: sources.length, uses: uses.length, currency: packet.currency, amountUnit: packet.amount_unit,
      asOf: packet.as_of, baselinePresent: baseline !== null },
  };
}
