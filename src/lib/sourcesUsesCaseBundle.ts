import { parseUniqueJson, type SourcesUsesConfiguration } from "@/data/sourcesUses";
import { type AnalysisContext, type AnalysisReport, type AnalysisRequest, analysisHash, verifyAnalysisResponse } from "./sourcesUsesAnalysis";
import { workspaceRequest } from "./sourcesUsesClient";
import { canonicalHash, canonicalJson, solveRequestHash, type SolveRequest } from "./sourcesUsesContract";
import { preflightProductionShape, type DataPreflightLineage } from "./sourcesUsesDataPreflight";
import { DEMO_PACK_VERSION } from "./sourcesUsesDemoPacks";
import expectations from "./sourcesUsesDemoExpectations.json";
import type { SolveResponse } from "./sourcesUsesSolver";

export const CASE_BUNDLE_VERSION = "sxu-case-bundle/1" as const;
export const MAX_CASE_BUNDLE_BYTES = 2 * 1024 * 1024;

type AnalysisArtifact = { request: AnalysisRequest; result: { solve: SolveResponse; analysis: AnalysisReport } };
type DemoIdentity = { pack_id: string; variant_id: string; pack_version: typeof DEMO_PACK_VERSION };

export interface CaseBundle {
  bundle_version: typeof CASE_BUNDLE_VERSION;
  origin_authenticated: false;
  source: {
    kind: "source_map" | "pinned_gallery_book";
    source_map_packet: string | null;
    source_map_packet_hash: string | null;
    lineage: DataPreflightLineage | null;
    demo: DemoIdentity | null;
  };
  units: { currency: string; amount_unit: string; basis: "native_currency" | "fictional_gallery_display"; conversion_applied: false };
  normalized_configuration: SourcesUsesConfiguration;
  artifact: AnalysisArtifact;
  identities: { configuration_hash: string; request_hash: string; analysis_hash: string; inputs_hash: string; results_hash: string };
  limitations: string[];
}

export interface CheckedCaseBundle {
  bundle: CaseBundle;
  configuration: SourcesUsesConfiguration;
  context: AnalysisContext;
  containsSim: boolean;
  sourceLineage: DataPreflightLineage | null;
  sourceMapPacketText: string | null;
}

const limitations = [
  "Stored solve and analysis results are historical calculations. Loading this bundle does not run a fresh solve or analysis.",
  "Source identities, evidence origins and reconciliation labels are supplied claims; origin is not authenticated.",
  "No balance verification, realized saving, funding action, production approval or qualified benchmark is established.",
];

/** The only non-source-map unit declaration accepted here is an exact pinned fictional gallery book. */
async function matchingGalleryBook(request: SolveRequest): Promise<DemoIdentity | null> {
  const requestHash = await solveRequestHash(request);
  const row = expectations.entries.find(entry => entry.configuration_hash === request.configuration_hash && entry.request_hash === requestHash);
  if (!row || expectations.demo_pack_version !== DEMO_PACK_VERSION || request.currency !== "USD" ||
      [...request.configuration.sources, ...request.configuration.uses, ...request.configuration.compatibility].some(record => record.provenance !== "sim")) return null;
  return { pack_id: row.pack_id, variant_id: row.variant_id, pack_version: DEMO_PACK_VERSION };
}

/** Assemble a complete historical case only from an independently checked analysis artifact. */
export async function createCaseBundle(
  configuration: SourcesUsesConfiguration,
  artifact: AnalysisArtifact,
  options: { sourceMapPacketText?: string; sourceLineage?: DataPreflightLineage } = {},
): Promise<CaseBundle> {
  if (artifact.request.api_schema_version !== "sxu-analysis/1") throw new Error("Unsupported case analysis version.");
  const request = await workspaceRequest(configuration, true);
  if (canonicalJson(request) !== canonicalJson(artifact.request.solve_request)) throw new Error("The analysis request belongs to a different funding book.");
  const verified = await verifyAnalysisResponse(artifact.request, artifact.result);
  const requestHash = await solveRequestHash(request);
  const reportHash = await analysisHash(artifact.request);
  if (verified.analysis.analysis_hash !== reportHash) throw new Error("The analysis identity did not reconcile.");

  let source: CaseBundle["source"];
  let units: CaseBundle["units"];
  if (options.sourceMapPacketText !== undefined) {
    const preflight = await preflightProductionShape(options.sourceMapPacketText);
    if (!preflight.valid || !preflight.configuration || !preflight.context || !preflight.lineage || !preflight.summary) {
      throw new Error("The source-map packet no longer passes preflight.");
    }
    const mappedRequest = await workspaceRequest(preflight.configuration, true);
    if (canonicalJson(mappedRequest) !== canonicalJson(request) ||
        canonicalJson(preflight.context) !== canonicalJson(artifact.request.context)) {
      throw new Error("The source-map packet does not reproduce this exact book and evidence. Recheck the edited case before bundling it.");
    }
    if (options.sourceLineage && canonicalJson(options.sourceLineage) !== canonicalJson(preflight.lineage)) {
      throw new Error("The supplied source lineage does not match the packet.");
    }
    source = { kind: "source_map", source_map_packet: options.sourceMapPacketText,
      source_map_packet_hash: await canonicalHash(parseUniqueJson(options.sourceMapPacketText)), lineage: preflight.lineage, demo: null };
    units = { currency: request.currency, amount_unit: preflight.summary.amountUnit, basis: "native_currency", conversion_applied: false };
  } else {
    if (options.sourceLineage) throw new Error("Source lineage requires its matching source-map packet.");
    const demo = await matchingGalleryBook(request);
    if (!demo) throw new Error("A replay bundle needs an unchanged pinned fictional gallery book or an unchanged preflight source-map packet with declared units.");
    source = { kind: "pinned_gallery_book", source_map_packet: null, source_map_packet_hash: null, lineage: null, demo };
    units = { currency: request.currency, amount_unit: "USD millions", basis: "fictional_gallery_display", conversion_applied: false };
  }

  const bundle: CaseBundle = {
    bundle_version: CASE_BUNDLE_VERSION,
    origin_authenticated: false,
    source,
    units,
    normalized_configuration: configuration,
    artifact: { request: artifact.request, result: verified },
    identities: {
      configuration_hash: request.configuration_hash,
      request_hash: requestHash,
      analysis_hash: reportHash,
      inputs_hash: await canonicalHash({ normalized_configuration: configuration, analysis_request: artifact.request }),
      results_hash: await canonicalHash(verified),
    },
    limitations,
  };
  if (new TextEncoder().encode(JSON.stringify(bundle)).length > MAX_CASE_BUNDLE_BYTES) throw new Error("Case bundle exceeds the 2 MiB import limit.");
  return bundle;
}

/** Re-derive all identities locally; stored outputs stay historical and require explicit fresh analysis. */
export async function checkCaseBundle(text: string): Promise<CheckedCaseBundle> {
  if (new TextEncoder().encode(text).length > MAX_CASE_BUNDLE_BYTES) throw new Error("Case bundle exceeds 2 MiB.");
  const candidate: unknown = parseUniqueJson(text);
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) throw new Error("Expected a versioned case bundle object.");
  const value = candidate as Record<string, unknown>;
  if (value.bundle_version !== CASE_BUNDLE_VERSION) throw new Error("Unsupported case bundle version.");
  if (value.origin_authenticated !== false) throw new Error("A case bundle cannot authenticate source origin.");
  if (!value.source || typeof value.source !== "object" || Array.isArray(value.source) ||
      !value.artifact || typeof value.artifact !== "object" || Array.isArray(value.artifact)) throw new Error("Case bundle is missing source or artifact fields.");
  const source = value.source as Record<string, unknown>;
  const recorded = value.artifact as AnalysisArtifact;
  if (!recorded.request || !recorded.result) throw new Error("Case bundle is missing its checked analysis artifact.");
  const packet = source.source_map_packet;
  if (packet !== null && typeof packet !== "string") throw new Error("Source-map packet must be a JSON string or null.");
  const rebuilt = await createCaseBundle(value.normalized_configuration as SourcesUsesConfiguration, recorded,
    packet === null ? {} : { sourceMapPacketText: packet, sourceLineage: source.lineage as DataPreflightLineage });
  if (canonicalJson(candidate) !== canonicalJson(rebuilt)) throw new Error("Case bundle identities, units, provenance or limitations do not reconcile.");
  return { bundle: rebuilt, configuration: rebuilt.normalized_configuration, context: rebuilt.artifact.request.context,
    containsSim: rebuilt.artifact.result.analysis.contains_sim,
    sourceLineage: rebuilt.source.lineage, sourceMapPacketText: rebuilt.source.source_map_packet };
}
