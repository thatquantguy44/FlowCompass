import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { syntheticEvidenceTemplate } from "./sourcesUsesAnalysisClient";
import { canonicalJson, solveRequestHash } from "./sourcesUsesContract";
import { workspaceRequest } from "./sourcesUsesClient";
import { DEMO_EVIDENCE_AS_OF } from "./sourcesUsesDemoEvidence";
import { DEMO_PACK_VERSION } from "./sourcesUsesDemoPacks";
import type { AnalysisContext } from "./sourcesUsesAnalysis";
import expectations from "./sourcesUsesDemoExpectations.json";

export const COST_RESILIENCE_DEMO_VERSION = "sxu-cost-resilience-demo/1" as const;
export type CostResilienceEvidenceKind = "complete" | "missing" | "mismatched";

/** Only unchanged, optimal SIM books can load this fictional trade-off companion. */
export async function matchingCostResilienceVariant(
  configuration: SourcesUsesConfiguration,
): Promise<"base" | "stress" | null> {
  if (configuration.schemaVersion !== 1 || expectations.demo_pack_version !== DEMO_PACK_VERSION) return null;
  if ([...configuration.sources, ...configuration.uses, ...configuration.compatibility].some(row => row.provenance !== "sim")) return null;
  try {
    const request = await workspaceRequest(configuration, true);
    const requestHash = await solveRequestHash(request);
    const entry = expectations.entries.find(row => row.pack_id === "cost-resilience"
      && (row.variant_id === "base" || row.variant_id === "stress")
      && row.status === "optimal"
      && row.configuration_hash === request.configuration_hash
      && row.request_hash === requestHash);
    return entry?.variant_id === "base" || entry?.variant_id === "stress" ? entry.variant_id : null;
  } catch {
    return null;
  }
}

/** Hash-bound, fictional maturity and counterparty claims for a declared one-day line-loss comparison. */
export async function createCostResilienceContext(
  configuration: SourcesUsesConfiguration,
  kind: CostResilienceEvidenceKind,
): Promise<AnalysisContext> {
  if (!(await matchingCostResilienceVariant(configuration))) {
    throw new Error("Fictional cost-of-resilience evidence requires an unchanged SIM cost-of-resilience demo book.");
  }
  const request = await workspaceRequest(configuration, true);
  const context = syntheticEvidenceTemplate(request, DEMO_EVIDENCE_AS_OF);
  context.sources = context.sources.map(row => ({
    ...row,
    maturity_date: row.source_id === "SHORT_TERM_LINE" ? "2026-11-28" : row.source_id === "TERM_FACILITY" ? "2026-12-27" : "2026-12-04",
    counterparty: row.source_id === "OPERATING_CASH" ? "Fictional treasury desk" : row.source_id === "SHORT_TERM_LINE" ? "Fictional short-term lender" : "Fictional term lender",
  }));
  if (kind === "missing") context.sources.find(row => row.source_id === "SHORT_TERM_LINE")!.maturity_date = null;
  if (kind === "mismatched") context.configuration_hash = "0".repeat(64);
  return context;
}

export async function identifyCostResilienceContext(
  configuration: SourcesUsesConfiguration,
  text: string,
): Promise<CostResilienceEvidenceKind | null> {
  if (!text || !(await matchingCostResilienceVariant(configuration))) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    for (const kind of ["complete", "missing", "mismatched"] as const) {
      if (canonicalJson(parsed) === canonicalJson(await createCostResilienceContext(configuration, kind))) return kind;
    }
  } catch { /* Other evidence is not a canned demo. */ }
  return null;
}
