import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { workspaceRequest } from "./sourcesUsesClient";
import { solveRequestHash } from "./sourcesUsesContract";
import { type CollateralEvidence, type CollateralInput } from "./sourcesUsesCollateral";
import { DEMO_PACK_VERSION } from "./sourcesUsesDemoPacks";
import expectations from "./sourcesUsesDemoExpectations.json";

export const COLLATERAL_DEMO_EVIDENCE_VERSION = "sxu-collateral-demo-evidence/1" as const;
export const COLLATERAL_DEMO_AS_OF = "2026-11-27T09:00:00.000Z" as const;
export type CollateralDemoEvidenceKind = "complete" | "incomplete";
type CollateralDemoVariant = "base" | "stress";

const LOT_ID = "SIM-LOT-01";

function fictionalEvidence(subject: string): CollateralEvidence {
  return {
    origin: `Fictional SIM ${subject} claim`,
    effective_at: "2026-11-27T08:30:00.000Z",
    captured_at: "2026-11-27T08:45:00.000Z",
    expires_at: "2026-11-27T12:00:00.000Z",
    provenance: "sim",
    reconciliation: "RECONCILED",
  };
}

function missingEvidence(): CollateralEvidence {
  return {
    origin: null, effective_at: null, captured_at: null, expires_at: null,
    provenance: "sim", reconciliation: "MISSING",
  };
}

/** Only an unchanged, pinned fictional optimal book can receive a canned lot snapshot. */
export async function matchingCollateralDemoVariant(configuration: SourcesUsesConfiguration): Promise<CollateralDemoVariant | null> {
  if (configuration.schemaVersion !== 1 || expectations.demo_pack_version !== DEMO_PACK_VERSION) return null;
  if ([...configuration.sources, ...configuration.uses, ...configuration.compatibility]
    .some(row => row.provenance !== "sim")) return null;
  try {
    const request = await workspaceRequest(configuration, true);
    const requestHash = await solveRequestHash(request);
    const entry = expectations.entries.find(row => row.pack_id === "collateral-haircut"
      && (row.variant_id === "base" || row.variant_id === "stress")
      && row.status === "optimal" && row.verified
      && row.configuration_hash === request.configuration_hash
      && row.request_hash === requestHash);
    return entry?.variant_id === "base" || entry?.variant_id === "stress" ? entry.variant_id : null;
  } catch {
    return null;
  }
}

/** Prepares declared SIM inputs only; the user must separately run a fresh solve and assessment. */
export async function createCollateralDemoSnapshot(
  configuration: SourcesUsesConfiguration,
  kind: CollateralDemoEvidenceKind,
): Promise<CollateralInput> {
  if (kind !== "complete" && kind !== "incomplete") throw new Error("Unknown fictional collateral evidence kind.");
  const variant = await matchingCollateralDemoVariant(configuration);
  if (!variant) throw new Error("Fictional collateral evidence requires an unchanged SIM collateral-haircut base or stress book.");
  const request = await workspaceRequest(configuration, true);
  const repo = configuration.sources.find(row => row.id === "REPO");
  if (!repo) throw new Error("The pinned fictional repo source is unavailable.");
  const stressed = variant === "stress";
  const existingCommitment = stressed ? 30 : 0;
  const assignedMarketValue = 120 - existingCommitment;
  return {
    schema_version: "sxu-collateral/1",
    configuration_hash: request.configuration_hash,
    request_hash: await solveRequestHash(request),
    snapshot_id: `${COLLATERAL_DEMO_EVIDENCE_VERSION}-${variant}-${kind}`,
    as_of: COLLATERAL_DEMO_AS_OF,
    currency: request.currency,
    commitments_complete: kind === "complete",
    inventory_evidence: fictionalEvidence("lot inventory"),
    commitments_evidence: kind === "complete" ? fictionalEvidence("cross-system commitments") : missingEvidence(),
    lots: [{
      resource_id: LOT_ID,
      legal_entity: repo.legalEntity,
      currency: request.currency,
      market_value: 120,
      aliases: [
        { system: "COLL", external_id: "SIM-COLL-LOT-01" },
        { system: "IBAL", external_id: "SIM-IBAL-LOT-01" },
      ],
      evidence: fictionalEvidence("lot ownership and value"),
    }],
    commitments: stressed ? [{
      claim_id: "SIM-EXISTING-PLEDGE-01", resource_id: LOT_ID,
      system: "IBAL", market_value: existingCommitment,
      evidence: fictionalEvidence("existing pledge"),
    }] : [],
    backed_sources: ["REPO"],
    assignments: [{
      assignment_id: "SIM-PROPOSED-REPO-01", resource_id: LOT_ID, source_id: "REPO",
      market_value: assignedMarketValue, haircut_pct: repo.haircutPct,
      eligibility: "ALLOWED", reuse: "ALLOWED", delivery: "ALLOWED",
      evidence: fictionalEvidence("eligibility, reuse and delivery"),
    }],
  };
}
