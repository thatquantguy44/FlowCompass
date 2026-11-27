import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { evidenceTemplate } from "./sourcesUsesAnalysisClient";
import type { AnalysisContext, SourceEvidence } from "./sourcesUsesAnalysis";
import { workspaceRequest } from "./sourcesUsesClient";
import { DEMO_EVIDENCE_AS_OF, matchingDemoEvidenceVariant } from "./sourcesUsesDemoEvidence";

export const DAILY_FUNDING_EVIDENCE_VERSION = "sxu-daily-funding-evidence/1" as const;
export const DAILY_FUNDING_AS_OF = DEMO_EVIDENCE_AS_OF;
export type DailyFundingEvidenceKind = "complete" | "partial" | "mismatched";

const effectiveAt = "2026-11-27T08:30:00.000Z";
const capturedAt = "2026-11-27T08:45:00.000Z";
const expiresAt = "2026-11-27T12:00:00.000Z";

function fictionalClaim(origin: string): SourceEvidence {
  return {
    origin, effective_at: effectiveAt, captured_at: capturedAt, expires_at: expiresAt,
    reconciliation: "RECONCILED", provenance: "sim",
  };
}

/** Dated fictional claims for only the exact daily-funding base/stress books. */
export async function createDailyFundingDemoContext(
  configuration: SourcesUsesConfiguration,
  kind: DailyFundingEvidenceKind,
): Promise<AnalysisContext> {
  if (!(await matchingDemoEvidenceVariant(configuration, "daily-funding"))) {
    throw new Error("Fictional daily-funding evidence requires an unchanged SIM daily-funding demo book.");
  }
  const request = await workspaceRequest(configuration, true);
  const blank = evidenceTemplate(request, DAILY_FUNDING_AS_OF);
  const context: AnalysisContext = {
    ...blank,
    sources: blank.sources.map(row => ({
      ...row,
      capacity: fictionalClaim("Fictional treasury capacity claim"),
      rate: fictionalClaim("Fictional treasury rate claim"),
    })),
    uses: blank.uses.map(row => ({ ...row, obligation: fictionalClaim("Fictional obligation desk claim") })),
    compatibility: blank.compatibility.map(row => ({ ...row, evidence: fictionalClaim("Fictional eligibility policy claim") })),
  };
  if (kind === "partial") {
    context.sources.find(row => row.source_id === "CASH")!.capacity = null;
    context.uses.find(row => row.use_id === "MARGIN")!.obligation = null;
    context.compatibility.find(row => row.source_id === "CASH" && row.use_id === "MARGIN")!.evidence = null;
  }
  if (kind === "mismatched") context.configuration_hash = "0".repeat(64);
  return context;
}
