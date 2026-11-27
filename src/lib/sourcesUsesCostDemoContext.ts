import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { syntheticEvidenceTemplate } from "./sourcesUsesAnalysisClient";
import { canonicalJson, solveRequestHash, toConfigurationContent, type SolveRequest } from "./sourcesUsesContract";
import { createDemoConfiguration } from "./sourcesUsesDemoPacks";
import expectations from "./sourcesUsesDemoExpectations.json";

const COST_DEMO_BASE = expectations.entries.find(row => row.pack_id === "funding-cost" && row.variant_id === "base");
const COST_DEMO_CONTENT = canonicalJson(toConfigurationContent(createDemoConfiguration("funding-cost", "base", "reference-only")));
export const COST_DEMO_AS_OF = "2026-11-27T09:00:00.000Z" as const;

/** Only the unchanged, explicitly fictional funding-cost base book offers this context. */
export function isFundingCostDemoConfiguration(configuration: SourcesUsesConfiguration): boolean {
  return canonicalJson(toConfigurationContent(configuration)) === COST_DEMO_CONTENT;
}

/**
 * A supplied fictional current allocation, not a prior observed position or a
 * solution manufactured from the model. Both versions use the same book and
 * as-of; the missing-fee version must leave net savings unavailable.
 */
export async function fundingCostDemoContext(request: SolveRequest, asOf: string, movementFee: "declared" | "missing") {
  if (!COST_DEMO_BASE || request.currency !== "USD" || request.configuration_hash !== COST_DEMO_BASE.configuration_hash
    || await solveRequestHash(request) !== COST_DEMO_BASE.request_hash) {
    throw new Error("Fictional cost evidence belongs only to the unchanged funding-cost base book.");
  }
  const context = syntheticEvidenceTemplate(request, asOf);
  return {
    ...context,
    horizon_days: 30,
    baseline: {
      configuration_hash: request.configuration_hash,
      as_of: asOf,
      currency: request.currency,
      flows: [
        { source_id: "REPO", use_id: "INVENTORY", nominal: 80 },
        { source_id: "REVOLVER", use_id: "BUFFER", nominal: 40 },
      ],
      movement_cost_bps: movementFee === "declared" ? 1 : null,
    },
  };
}
