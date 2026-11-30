import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { syntheticEvidenceTemplate } from "./sourcesUsesAnalysisClient";
import { canonicalJson, solveRequestHash } from "./sourcesUsesContract";
import { workspaceRequest } from "./sourcesUsesClient";
import { DEMO_EVIDENCE_AS_OF } from "./sourcesUsesDemoEvidence";
import { DEMO_PACK_VERSION } from "./sourcesUsesDemoPacks";
import type { AnalysisContext } from "./sourcesUsesAnalysis";
import type { ReverseStressInput } from "./sourcesUsesReverseStress";
import expectations from "./sourcesUsesDemoExpectations.json";

export const LIQUIDITY_CONTINGENCY_DEMO_VERSION = "sxu-liquidity-contingency-demo/1" as const;
export type LiquidityContingencyEvidenceKind = "complete" | "missing" | "mismatched";

/** Only unchanged, optimal SIM books can load this fictional analysis companion. */
export async function matchingLiquidityContingencyVariant(
  configuration: SourcesUsesConfiguration,
): Promise<"base" | "stress" | null> {
  if (configuration.schemaVersion !== 1 || expectations.demo_pack_version !== DEMO_PACK_VERSION) return null;
  if ([...configuration.sources, ...configuration.uses, ...configuration.compatibility].some(row => row.provenance !== "sim")) return null;
  try {
    const request = await workspaceRequest(configuration, true);
    const requestHash = await solveRequestHash(request);
    const entry = expectations.entries.find(row => row.pack_id === "liquidity-contingency"
      && (row.variant_id === "base" || row.variant_id === "stress")
      && row.status === "optimal"
      && row.configuration_hash === request.configuration_hash
      && row.request_hash === requestHash);
    return entry?.variant_id === "base" || entry?.variant_id === "stress" ? entry.variant_id : null;
  } catch {
    return null;
  }
}

/** Hash-bound, fictional maturity and counterparty inputs for resilience analysis. */
export async function createLiquidityContingencyContext(
  configuration: SourcesUsesConfiguration,
  kind: LiquidityContingencyEvidenceKind,
): Promise<AnalysisContext> {
  if (!(await matchingLiquidityContingencyVariant(configuration))) {
    throw new Error("Fictional liquidity-contingency evidence requires an unchanged SIM liquidity-contingency demo book.");
  }
  const request = await workspaceRequest(configuration, true);
  const context = syntheticEvidenceTemplate(request, DEMO_EVIDENCE_AS_OF);
  context.sources = context.sources.map(row => ({
    ...row,
    maturity_date: row.source_id === "SUPPLIER_LINE" ? "2026-11-28" : row.source_id === "BACKUP_FACILITY" ? "2026-12-27" : "2026-12-04",
    counterparty: row.source_id === "OPERATING_CASH" ? "Fictional operating desk" : row.source_id === "BACKUP_FACILITY" ? "Fictional backup lender" : "Fictional supplier-line lender",
  }));
  if (kind === "missing") context.sources.find(row => row.source_id === "SUPPLIER_LINE")!.maturity_date = null;
  if (kind === "mismatched") context.configuration_hash = "0".repeat(64);
  return context;
}

export async function identifyLiquidityContingencyContext(
  configuration: SourcesUsesConfiguration,
  text: string,
): Promise<LiquidityContingencyEvidenceKind | null> {
  if (!text || !(await matchingLiquidityContingencyVariant(configuration))) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    for (const kind of ["complete", "missing", "mismatched"] as const) {
      if (canonicalJson(parsed) === canonicalJson(await createLiquidityContingencyContext(configuration, kind))) return kind;
    }
  } catch { /* Other evidence is not a canned demo. */ }
  return null;
}

/** A declared, non-probabilistic grid; it does not add a source or authorize recovery. */
export async function createLiquidityContingencyReverseStress(
  configuration: SourcesUsesConfiguration,
): Promise<ReverseStressInput> {
  if ((await matchingLiquidityContingencyVariant(configuration)) !== "base") {
    throw new Error("Fictional liquidity-contingency reverse stress requires the unchanged SIM base book.");
  }
  const request = await workspaceRequest(configuration, true);
  return {
    schema_version: "sxu-reverse-stress/1",
    configuration_hash: request.configuration_hash,
    request_hash: await solveRequestHash(request),
    as_of: DEMO_EVIDENCE_AS_OF,
    levels: [0, 0.5, 1],
    source_shocks: [
      { source_id: "OPERATING_CASH", capacity_loss_pct: 100, haircut_add_pct: 0 },
      { source_id: "BACKUP_FACILITY", capacity_loss_pct: 100, haircut_add_pct: 0 },
    ],
    use_shocks: [],
    timing: null,
    recovery: null,
    collateral: null,
  };
}
