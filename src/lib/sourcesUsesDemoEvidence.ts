import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { workspaceRequest } from "./sourcesUsesClient";
import { canonicalJson, solveRequestHash } from "./sourcesUsesContract";
import { syntheticEvidenceTemplate } from "./sourcesUsesAnalysisClient";
import type { AnalysisContext } from "./sourcesUsesAnalysis";
import type { IntradayInput, TimingEvidence } from "./sourcesUsesIntraday";
import { DEMO_PACK_VERSION } from "./sourcesUsesDemoPacks";
import expectations from "./sourcesUsesDemoExpectations.json";

export const DEMO_EVIDENCE_VERSION = "sxu-demo-evidence/1" as const;
export const DEMO_EVIDENCE_AS_OF = "2026-11-27T09:00:00.000Z" as const;
export type DemoEvidenceKind = "complete" | "missing" | "stale";
export type RepoDemoPackId = "repo-refinancing" | "repo-maturity-cliff";
export interface RepoDemoEvidenceMatch { packId: RepoDemoPackId; variant: "base" | "stress"; }

/** Only the pinned, unchanged SIM base/stress books can receive demo evidence. */
export async function matchingDemoEvidenceVariant(
  configuration: SourcesUsesConfiguration,
  packId: "daily-funding" | RepoDemoPackId | "margin-call" | "payment-day-triage" | "intraday-settlement",
): Promise<"base" | "stress" | null> {
  if (configuration.schemaVersion !== 1 || expectations.demo_pack_version !== DEMO_PACK_VERSION) return null;
  if ([...configuration.sources, ...configuration.uses, ...configuration.compatibility].some(row => row.provenance !== "sim")) return null;
  try {
    const request = await workspaceRequest(configuration, true);
    const requestHash = await solveRequestHash(request);
    const entry = expectations.entries.find(row => row.pack_id === packId
      && (row.variant_id === "base" || row.variant_id === "stress")
      && row.status === "optimal"
      && row.configuration_hash === request.configuration_hash
      && row.request_hash === requestHash);
    return entry?.variant_id === "base" || entry?.variant_id === "stress" ? entry.variant_id : null;
  } catch {
    return null;
  }
}

/** Identifies either repo-focused fictional pack without treating source labels as maturity evidence. */
export async function matchingRepoDemoEvidence(configuration: SourcesUsesConfiguration): Promise<RepoDemoEvidenceMatch | null> {
  for (const packId of ["repo-refinancing", "repo-maturity-cliff"] as const) {
    const variant = await matchingDemoEvidenceVariant(configuration, packId);
    if (variant) return { packId, variant };
  }
  return null;
}

export async function createRepoDemoContext(configuration: SourcesUsesConfiguration, kind: DemoEvidenceKind): Promise<AnalysisContext> {
  const match = await matchingRepoDemoEvidence(configuration);
  if (!match) throw new Error("Fictional repo evidence requires an unchanged SIM repo demo book.");
  const request = await workspaceRequest(configuration, true);
  const context = syntheticEvidenceTemplate(request, DEMO_EVIDENCE_AS_OF);
  context.sources = context.sources.map(row => ({
    ...row,
    maturity_date: row.source_id === "REPO" ? "2026-11-28" : row.source_id === "FACILITY" && match.packId === "repo-maturity-cliff" ? "2026-12-04" : "2026-12-27",
    counterparty: row.source_id === "CASH" ? "Fictional internal desk" : row.source_id === "REPO" ? "Fictional repo lender" : "Fictional facility lender",
  }));
  if (kind === "missing") context.sources.find(row => row.source_id === "REPO")!.maturity_date = null;
  if (kind === "stale") context.configuration_hash = "0".repeat(64);
  return context;
}

export async function identifyRepoDemoContext(configuration: SourcesUsesConfiguration, text: string): Promise<DemoEvidenceKind | null> {
  if (!text || !(await matchingRepoDemoEvidence(configuration))) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    for (const kind of ["complete", "missing", "stale"] as const) {
      if (canonicalJson(parsed) === canonicalJson(await createRepoDemoContext(configuration, kind))) return kind;
    }
  } catch { /* Other evidence is not a canned demo. */ }
  return null;
}

function timingEvidence(): TimingEvidence {
  return {
    origin: "Fictional SIM timing example", captured_at: "2026-11-27T08:00:00.000Z",
    expires_at: "2026-11-28T09:00:00.000Z", provenance: "sim", reconciliation: "RECONCILED",
  };
}

export async function createMarginDemoTiming(configuration: SourcesUsesConfiguration, kind: DemoEvidenceKind): Promise<IntradayInput> {
  if (!(await matchingDemoEvidenceVariant(configuration, "margin-call"))) throw new Error("Fictional margin timing requires an unchanged SIM margin demo book.");
  const request = await workspaceRequest(configuration, true);
  const timing: IntradayInput = {
    schema_version: "sxu-intraday/1",
    configuration_hash: request.configuration_hash,
    request_hash: await solveRequestHash(request),
    as_of: DEMO_EVIDENCE_AS_OF,
    sources: request.configuration.sources.map(source => ({
      source_id: source.id,
      instruction_at: DEMO_EVIDENCE_AS_OF,
      available_at: source.id === "CASH" ? "2026-11-27T09:30:00.000Z" : "2026-11-27T11:00:00.000Z",
      cutoff_at: "2026-11-27T10:00:00.000Z",
      time_to_cash_minutes: source.id === "CASH" ? 30 : 120,
      calendar: "OPEN",
      evidence: timingEvidence(),
    })),
    uses: request.configuration.uses.map(use => ({
      use_id: use.id,
      deadline_at: use.id === "SETTLEMENT" ? "2026-11-27T10:00:00.000Z" : "2026-11-27T10:30:00.000Z",
      evidence: timingEvidence(),
    })),
  };
  if (kind === "missing") timing.uses.find(use => use.use_id === "MARGIN")!.deadline_at = null;
  if (kind === "stale") timing.request_hash = "0".repeat(64);
  return timing;
}

/** Explicit fictional timing for the payment-day triage book; it does not establish an actual payment outcome. */
export async function createPaymentDayDemoTiming(configuration: SourcesUsesConfiguration, kind: DemoEvidenceKind): Promise<IntradayInput> {
  if (!(await matchingDemoEvidenceVariant(configuration, "payment-day-triage"))) throw new Error("Fictional payment-day timing requires an unchanged SIM payment-day triage demo book.");
  const request = await workspaceRequest(configuration, true);
  const timing: IntradayInput = {
    schema_version: "sxu-intraday/1",
    configuration_hash: request.configuration_hash,
    request_hash: await solveRequestHash(request),
    as_of: DEMO_EVIDENCE_AS_OF,
    sources: request.configuration.sources.map(source => ({
      source_id: source.id,
      instruction_at: DEMO_EVIDENCE_AS_OF,
      available_at: source.id === "CASH" ? "2026-11-27T09:10:00.000Z" : "2026-11-27T11:15:00.000Z",
      cutoff_at: "2026-11-27T10:00:00.000Z",
      time_to_cash_minutes: source.id === "CASH" ? 10 : 135,
      calendar: "OPEN",
      evidence: timingEvidence(),
    })),
    uses: request.configuration.uses.map(use => ({
      use_id: use.id,
      deadline_at: ({ PAYROLL: "2026-11-27T10:00:00.000Z", TAX: "2026-11-27T10:30:00.000Z", MARGIN: "2026-11-27T10:45:00.000Z", SETTLEMENT: "2026-11-27T12:00:00.000Z", SUPPLIER: "2026-11-27T13:00:00.000Z" } as Record<string, string>)[use.id] ?? null,
      evidence: timingEvidence(),
    })),
  };
  if (kind === "missing") timing.uses.find(use => use.use_id === "MARGIN")!.deadline_at = null;
  if (kind === "stale") timing.request_hash = "0".repeat(64);
  return timing;
}

/** Opt-in fictional schedules bound to the exact intraday demo request. */
export async function createIntradaySettlementTiming(configuration: SourcesUsesConfiguration, kind: DemoEvidenceKind): Promise<IntradayInput> {
  const variant = await matchingDemoEvidenceVariant(configuration, "intraday-settlement");
  if (!variant) throw new Error("Fictional intraday timing requires an unchanged SIM intraday settlement demo book.");
  const request = await workspaceRequest(configuration, true);
  const timing: IntradayInput = {
    schema_version: "sxu-intraday/1", configuration_hash: request.configuration_hash,
    request_hash: await solveRequestHash(request), as_of: DEMO_EVIDENCE_AS_OF,
    sources: request.configuration.sources.map(source => ({
      source_id: source.id, instruction_at: DEMO_EVIDENCE_AS_OF,
      available_at: source.id === "CASH" ? "2026-11-27T09:00:00Z" : variant === "base" ? "2026-11-27T11:00:00Z" : "2026-11-27T13:00:00Z",
      cutoff_at: "2026-11-27T10:00:00Z", time_to_cash_minutes: source.id === "CASH" ? 0 : variant === "base" ? 120 : 240,
      calendar: "OPEN", evidence: timingEvidence(),
    })),
    uses: request.configuration.uses.map(use => ({use_id: use.id, deadline_at: use.id === "PAYROLL" ? "2026-11-27T10:00:00Z" : "2026-11-27T12:00:00Z", evidence: timingEvidence()})),
  };
  if (kind === "missing") timing.uses.find(use => use.use_id === "SETTLEMENT")!.deadline_at = null;
  if (kind === "stale") timing.request_hash = "0".repeat(64);
  return timing;
}
