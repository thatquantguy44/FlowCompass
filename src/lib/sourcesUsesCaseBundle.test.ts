import { describe, expect, it } from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/analysis-vectors.json";
import { analysisReport, type AnalysisRequest } from "./sourcesUsesAnalysis";
import { createCaseBundle, checkCaseBundle } from "./sourcesUsesCaseBundle";
import { preflightProductionShape, type SourceMapPacket } from "./sourcesUsesDataPreflight";
import { verifySolveResponse } from "./sourcesUsesSolver";

const vector = vectors[0];
const artifact = () => ({ request: structuredClone(vector.request), result: structuredClone(vector.result) }) as unknown as Parameters<typeof createCaseBundle>[1];

function packet(): SourceMapPacket {
  const payload = vector.request as unknown as AnalysisRequest;
  const book = payload.solve_request.configuration;
  const context = payload.context;
  return {
    schema_version: "sxu-source-map/1",
    source_system: "Fictional test ledger export",
    export_id: "fictional-vector-export-001",
    exported_at: "2026-11-13T13:00:00Z",
    book_id: "fictional-vector-book-001",
    book_name: "Fictional vector book",
    book_description: "Offline historical replay case",
    book_updated_at: "2026-11-13T12:30:00Z",
    currency: payload.solve_request.currency,
    amount_unit: payload.solve_request.currency,
    rate_unit: "basis_points_per_year",
    haircut_unit: "percent",
    as_of: context.as_of,
    horizon_days: context.horizon_days,
    sources: book.sources.map(row => {
      const evidence = context.sources.find(item => item.source_id === row.id)!;
      return { source_id: row.id, label: row.label, category: row.category, capacity_native: row.amount, cost_bps: row.cost_bps,
        currency: row.currency, legal_entity: row.legal_entity, asset_class: row.asset_class, tenor_days: row.tenor_days,
        priority_tier: row.priority_tier, minimum_native: row.minimum, maximum_native: row.maximum, lot_size_native: row.lot_size,
        haircut_pct: row.haircut_pct, internality: row.internality, tags: row.tags, provenance: row.provenance as "user_input",
        maturity_date: evidence.maturity_date, counterparty: evidence.counterparty,
        capacity_evidence: evidence.capacity, rate_evidence: evidence.rate };
    }),
    uses: book.uses.map(row => ({
      use_id: row.id, label: row.label, category: row.category, obligation_native: row.amount, bid_bps: row.bid_bps,
      currency: row.currency, legal_entity: row.legal_entity, asset_class: row.asset_class, tenor_days: row.tenor_days,
      priority_tier: row.priority_tier, minimum_native: row.minimum, maximum_native: row.maximum, lot_size_native: row.lot_size,
      policy: row.policy, shortfall_penalty_bps: row.shortfall_penalty_bps, tags: row.tags, provenance: row.provenance as "user_input",
      obligation_evidence: context.uses.find(item => item.use_id === row.id)!.obligation,
    })),
    eligibility: book.compatibility.map(row => ({
      source_id: row.source_id, use_id: row.use_id, status: row.status as "allowed", note: row.note,
      provenance: row.provenance as "user_input",
      evidence: context.compatibility.find(item => item.source_id === row.source_id && item.use_id === row.use_id)!.evidence,
    })),
    baseline: context.baseline && {
      configuration_hash: context.baseline.configuration_hash, as_of: context.baseline.as_of,
      currency: context.baseline.currency, amount_unit: context.baseline.currency,
      flows: context.baseline.flows.map(flow => ({ source_id: flow.source_id, use_id: flow.use_id, nominal_native: flow.nominal })),
      movement_cost_bps: context.baseline.movement_cost_bps,
    },
  };
}

async function mappedCase() {
  const sourceMapPacketText = JSON.stringify(packet());
  const preflight = await preflightProductionShape(sourceMapPacketText);
  expect(preflight.status).toBe("READY");
  const configuration = { ...preflight.configuration!, id: "cfg-browser-copy" };
  return { configuration, sourceMapPacketText, lineage: preflight.lineage! };
}

describe("versioned SXU case bundle", () => {
  it("round-trips a checked historical analysis with native units and supplied source lineage", async () => {
    const source = await mappedCase();
    const bundle = await createCaseBundle(source.configuration, artifact(), { sourceMapPacketText: source.sourceMapPacketText, sourceLineage: source.lineage });
    expect(bundle.bundle_version).toBe("sxu-case-bundle/1");
    expect(bundle.source).toMatchObject({ kind: "source_map", lineage: { sourceBookId: "fictional-vector-book-001", originAuthenticated: false } });
    expect(bundle.units).toEqual({ currency: "USD", amount_unit: "USD", basis: "native_currency", conversion_applied: false });
    expect(bundle.origin_authenticated).toBe(false);
    expect(bundle.identities.configuration_hash).toBe(vector.request.solve_request.configuration_hash);
    expect(bundle.identities.analysis_hash).toBe(vector.result.analysis.analysis_hash);
    const checked = await checkCaseBundle(JSON.stringify(bundle));
    expect(checked.configuration.id).toBe("cfg-browser-copy");
    expect(checked.context).toEqual(vector.request.context);
    expect(checked.sourceMapPacketText).toBe(source.sourceMapPacketText);
    expect(checked.containsSim).toBe(false);
  });

  it("rejects changed source mappings, units, result identities and undeclared bundle versions", async () => {
    const source = await mappedCase();
    const bundle = await createCaseBundle(source.configuration, artifact(), { sourceMapPacketText: source.sourceMapPacketText });
    const changedPacket = structuredClone(bundle);
    changedPacket.source.source_map_packet = changedPacket.source.source_map_packet!.replace("Fictional test ledger", "Different test ledger");
    await expect(checkCaseBundle(JSON.stringify(changedPacket))).rejects.toThrow(/source-map packet|reconcile|lineage/);
    const changedUnit = structuredClone(bundle);
    changedUnit.units.amount_unit = "USD millions";
    await expect(checkCaseBundle(JSON.stringify(changedUnit))).rejects.toThrow(/reconcile/);
    const changedResult = structuredClone(bundle);
    changedResult.artifact.result.solve.request_hash = "0".repeat(64);
    await expect(checkCaseBundle(JSON.stringify(changedResult))).rejects.toThrow();
    const changedIdentity = structuredClone(bundle);
    changedIdentity.identities.results_hash = "0".repeat(64);
    await expect(checkCaseBundle(JSON.stringify(changedIdentity))).rejects.toThrow(/reconcile/);
    await expect(checkCaseBundle(JSON.stringify({ ...bundle, bundle_version: "sxu-case-bundle/2" }))).rejects.toThrow(/version/);
    const changedAnalysisVersion = structuredClone(bundle) as unknown as { artifact: { request: { api_schema_version: string } } };
    changedAnalysisVersion.artifact.request.api_schema_version = "sxu-analysis/2";
    await expect(checkCaseBundle(JSON.stringify(changedAnalysisVersion))).rejects.toThrow(/analysis version/);
  });

  it("does not attach a raw packet to edited evidence or infer units for an arbitrary workspace book", async () => {
    const source = await mappedCase();
    const changed = artifact();
    changed.request.context = structuredClone(changed.request.context);
    changed.request.context.horizon_days = 31;
    changed.result.analysis = await analysisReport(changed.request, await verifySolveResponse(changed.request.solve_request, changed.result.solve));
    await expect(createCaseBundle(source.configuration, changed, { sourceMapPacketText: source.sourceMapPacketText })).rejects.toThrow(/does not reproduce/);
    await expect(createCaseBundle(source.configuration, artifact())).rejects.toThrow(/pinned fictional gallery|source-map/);
  });

  it("rejects duplicate JSON keys before interpreting a stored bundle", async () => {
    const source = await mappedCase();
    const bundle = await createCaseBundle(source.configuration, artifact(), { sourceMapPacketText: source.sourceMapPacketText });
    const duplicate = JSON.stringify(bundle).replace('"bundle_version":"sxu-case-bundle/1"', '"bundle_version":"sxu-case-bundle/1","bundle_version":"sxu-case-bundle/1"');
    await expect(checkCaseBundle(duplicate)).rejects.toThrow(/Duplicate JSON key/);
  });
});
