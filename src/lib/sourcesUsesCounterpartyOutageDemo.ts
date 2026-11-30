import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { syntheticEvidenceTemplate } from "./sourcesUsesAnalysisClient";
import { canonicalJson, solveRequestHash } from "./sourcesUsesContract";
import { workspaceRequest } from "./sourcesUsesClient";
import { DEMO_EVIDENCE_AS_OF } from "./sourcesUsesDemoEvidence";
import { DEMO_PACK_VERSION } from "./sourcesUsesDemoPacks";
import type { AnalysisContext } from "./sourcesUsesAnalysis";
import expectations from "./sourcesUsesDemoExpectations.json";

export const COUNTERPARTY_OUTAGE_DEMO_VERSION = "sxu-counterparty-outage-demo/1" as const;
export type CounterpartyOutageEvidenceKind = "complete" | "missing" | "mismatched";

/** Only unchanged, optimal SIM books can load this fictional outage companion. */
export async function matchingCounterpartyOutageVariant(
  configuration: SourcesUsesConfiguration,
): Promise<"base" | "stress" | null> {
  if (configuration.schemaVersion !== 1 || expectations.demo_pack_version !== DEMO_PACK_VERSION) return null;
  if ([...configuration.sources, ...configuration.uses, ...configuration.compatibility].some(row => row.provenance !== "sim")) return null;
  try {
    const request = await workspaceRequest(configuration, true);
    const requestHash = await solveRequestHash(request);
    const entry = expectations.entries.find(row => row.pack_id === "counterparty-outage"
      && (row.variant_id === "base" || row.variant_id === "stress")
      && row.status === "optimal"
      && row.configuration_hash === request.configuration_hash
      && row.request_hash === requestHash);
    return entry?.variant_id === "base" || entry?.variant_id === "stress" ? entry.variant_id : null;
  } catch {
    return null;
  }
}

/** Hash-bound, fictional counterparty and maturity claims for a declared source-removal what-if. */
export async function createCounterpartyOutageContext(
  configuration: SourcesUsesConfiguration,
  kind: CounterpartyOutageEvidenceKind,
): Promise<AnalysisContext> {
  if (!(await matchingCounterpartyOutageVariant(configuration))) {
    throw new Error("Fictional counterparty-outage evidence requires an unchanged SIM counterparty-outage demo book.");
  }
  const request = await workspaceRequest(configuration, true);
  const context = syntheticEvidenceTemplate(request, DEMO_EVIDENCE_AS_OF);
  context.sources = context.sources.map(row => ({
    ...row,
    maturity_date: row.source_id === "COUNTERPARTY_LINE" ? "2026-11-28" : row.source_id === "BACKUP_FACILITY" ? "2026-12-27" : "2026-12-04",
    counterparty: row.source_id === "OPERATING_CASH" ? "Fictional treasury desk" : row.source_id === "COUNTERPARTY_LINE" ? "Fictional dealer North" : "Fictional backup lender",
  }));
  if (kind === "missing") context.sources.find(row => row.source_id === "COUNTERPARTY_LINE")!.maturity_date = null;
  if (kind === "mismatched") context.configuration_hash = "0".repeat(64);
  return context;
}

export async function identifyCounterpartyOutageContext(
  configuration: SourcesUsesConfiguration,
  text: string,
): Promise<CounterpartyOutageEvidenceKind | null> {
  if (!text || !(await matchingCounterpartyOutageVariant(configuration))) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    for (const kind of ["complete", "missing", "mismatched"] as const) {
      if (canonicalJson(parsed) === canonicalJson(await createCounterpartyOutageContext(configuration, kind))) return kind;
    }
  } catch { /* Other evidence is not a canned demo. */ }
  return null;
}
