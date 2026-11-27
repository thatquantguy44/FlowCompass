import { describe, expect, it } from "vitest";
import validFixture from "../../contracts/sources_uses/fixtures/source-map-v1-valid.json";
import invalidFixture from "../../contracts/sources_uses/fixtures/source-map-v1-invalid.json";
import { configurationToCsv, parseConfigurationCsv, parseConfigurationJson } from "@/data/sourcesUses";
import { preflightProductionShape, type SourceMapPacket } from "./sourcesUsesDataPreflight";
import { workspaceRequest } from "./sourcesUsesClient";

const fixture = (): SourceMapPacket => structuredClone(validFixture) as unknown as SourceMapPacket;
const inspect = (packet: SourceMapPacket) => preflightProductionShape(JSON.stringify(packet));
const errors = (result: Awaited<ReturnType<typeof inspect>>) => result.findings.filter(item => item.severity === "error");

describe("offline source-system mapping preflight", () => {
  it("maps the fictional export into deterministic book and hash-bound evidence without authenticating origin", async () => {
    const packet = fixture();
    const first = await inspect(packet);
    expect(first.status).toBe("READY");
    expect(first.valid).toBe(true);
    expect(first.configuration?.sources.map(row => row.id)).toEqual(["src-cash", "src-repo"]);
    expect(first.context?.configuration_hash).toBe(first.lineage?.configurationHash);
    expect(first.lineage).toMatchObject({ sourceSystem: "Fictional Treasury Export", exportId: "fictional-export-001", originAuthenticated: false, containsSim: true });
    expect(first.summary).toEqual({ sources: 2, uses: 2, currency: "USD", amountUnit: "USD", asOf: "2026-06-01T12:00:00Z", baselinePresent: false });
    expect(first.findings).toContainEqual(expect.objectContaining({ path: "baseline", severity: "warning" }));
    expect((await workspaceRequest(first.configuration!, true)).configuration_hash).toBe(first.context?.configuration_hash);
    const jsonBook = parseConfigurationJson(JSON.stringify(first.configuration));
    const csvBook = parseConfigurationCsv(configurationToCsv(first.configuration!));
    expect((await workspaceRequest(jsonBook, true)).configuration_hash).toBe(first.lineage?.configurationHash);
    expect((await workspaceRequest(csvBook, true)).configuration_hash).toBe(first.lineage?.configurationHash);

    packet.sources.reverse(); packet.uses.reverse(); packet.eligibility.reverse();
    const reordered = await inspect(packet);
    expect(reordered.status).toBe("READY");
    expect(reordered.configuration).toEqual(first.configuration);
    expect(reordered.context).toEqual(first.context);
    expect(reordered.lineage?.configurationHash).toBe(first.lineage?.configurationHash);
  });

  it("permits explicit non-SIM user input offline while still marking its origin unauthenticated", async () => {
    const packet = fixture();
    for (const source of packet.sources) { source.provenance = "user_input"; source.capacity_evidence!.provenance = "user_input"; source.rate_evidence!.provenance = "user_input"; }
    for (const use of packet.uses) { use.provenance = "user_input"; use.obligation_evidence!.provenance = "user_input"; }
    for (const rule of packet.eligibility) { rule.provenance = "user_input"; rule.evidence!.provenance = "user_input"; }
    const result = await inspect(packet);
    expect(result.status).toBe("READY");
    expect(result.lineage).toMatchObject({ containsSim: false, originAuthenticated: false });
    expect(result.configuration?.sources[0].provenance).toBe("user_input");
  });

  it("tracks SIM evidence even when book rows are user input", async () => {
    const packet = fixture();
    packet.sources.forEach(row => { row.provenance = "user_input"; });
    packet.uses.forEach(row => { row.provenance = "user_input"; });
    packet.eligibility.forEach(row => { row.provenance = "user_input"; });
    const result = await inspect(packet);
    expect(result.status).toBe("READY");
    expect(result.lineage?.containsSim).toBe(true);
  });

  it("rejects missing or duplicate eligibility and diagnoses original uploaded row indices", async () => {
    const missing = await preflightProductionShape(JSON.stringify(invalidFixture));
    expect(missing.status).toBe("BLOCKED");
    expect(errors(missing)).toContainEqual(expect.objectContaining({ path: "eligibility[src-cash,use-margin]" }));
    const packet = fixture();
    packet.sources.reverse();
    packet.sources[1].currency = "EUR";
    const result = await inspect(packet);
    expect(errors(result)).toContainEqual(expect.objectContaining({ path: "sources[1].currency" }));
    packet.sources[1].currency = "USD";
    packet.eligibility.push({ ...packet.eligibility[0] });
    expect(errors(await inspect(packet))).toContainEqual(expect.objectContaining({ path: "eligibility[4]", message: "Duplicate eligibility pair." }));
  });

  it("rejects ambiguous units, currency, MIP-only rules, and service input bounds", async () => {
    const packet = fixture();
    packet.amount_unit = "EUR";
    expect(errors(await inspect(packet))).toContainEqual(expect.objectContaining({ path: "amount_unit" }));
    packet.amount_unit = "USD_mm";
    expect(errors(await inspect(packet))).toContainEqual(expect.objectContaining({ path: "amount_unit" }));
    packet.amount_unit = "USD";
    packet.sources[0].minimum_native = 1;
    expect(errors(await inspect(packet))).toContainEqual(expect.objectContaining({ path: "sources[0]" }));
    packet.sources[0].minimum_native = null;
    packet.uses[0].obligation_native = 1e-7;
    expect(errors(await inspect(packet))).toContainEqual(expect.objectContaining({ path: "uses[0].obligation_native" }));
    packet.uses[0].obligation_native = 90;
    packet.sources = Array.from({ length: 51 }, (_, index) => ({ ...packet.sources[0], source_id: `src-${index}` }));
    expect(errors(await inspect(packet))).toContainEqual(expect.objectContaining({ path: "sources" }));
    const tooLarge = await preflightProductionShape(" ".repeat(524289));
    expect(errors(tooLarge)).toContainEqual(expect.objectContaining({ path: "packet", message: expect.stringContaining("512 KiB") }));
  });

  it("rejects stale, future, conflicting, or incomplete declared evidence", async () => {
    const packet = fixture();
    packet.sources[0].capacity_evidence!.expires_at = packet.as_of;
    expect(errors(await inspect(packet))).toContainEqual(expect.objectContaining({ path: "sources[0].capacity_evidence", message: expect.stringContaining("expired") }));
    packet.sources[0].capacity_evidence!.expires_at = "2026-06-02T00:00:00Z";
    packet.sources[0].capacity_evidence!.effective_at = "2026-06-02T00:00:00Z";
    expect(errors(await inspect(packet))).toContainEqual(expect.objectContaining({ path: "sources[0].capacity_evidence", message: expect.stringContaining("future effective") }));
    packet.sources[0].capacity_evidence!.effective_at = "2026-05-31T00:00:00Z";
    packet.sources[0].capacity_evidence!.reconciliation = "CONFLICT";
    expect(errors(await inspect(packet))).toContainEqual(expect.objectContaining({ path: "sources[0].capacity_evidence", message: expect.stringContaining("conflict") }));
    packet.sources[0].capacity_evidence!.reconciliation = "RECONCILED";
    packet.sources[0].capacity_evidence!.origin = null;
    expect(errors(await inspect(packet))).toContainEqual(expect.objectContaining({ path: "sources[0].capacity_evidence", message: expect.stringContaining("requires origin") }));
    packet.sources[0].capacity_evidence = null;
    const missing = await inspect(packet);
    expect(missing.status).toBe("READY");
    expect(missing.findings).toContainEqual(expect.objectContaining({ path: "sources[0].capacity_evidence", severity: "warning" }));
    expect(missing.context?.sources[0].capacity).toBeNull();
  });

  it("binds an optional declared current plan without claiming comparable savings", async () => {
    const packet = fixture();
    const first = await inspect(packet);
    packet.baseline = { configuration_hash: first.lineage!.configurationHash, as_of: packet.as_of, currency: "USD", amount_unit: "USD",
      flows: [{ source_id: "src-cash", use_id: "use-margin", nominal_native: 90 }], movement_cost_bps: null };
    const result = await inspect(packet);
    expect(result.status).toBe("READY");
    expect(result.summary?.baselinePresent).toBe(true);
    expect(result.context?.baseline?.flows).toEqual([{ source_id: "src-cash", use_id: "use-margin", nominal: 90 }]);
    expect(result.findings).toContainEqual(expect.objectContaining({ path: "baseline", severity: "warning", message: expect.stringContaining("declared only") }));
    expect(result.findings).toContainEqual(expect.objectContaining({ path: "baseline.movement_cost_bps", severity: "warning" }));
    packet.baseline.configuration_hash = "0".repeat(64);
    expect(errors(await inspect(packet))).toContainEqual(expect.objectContaining({ path: "baseline.configuration_hash" }));
    packet.baseline.configuration_hash = first.lineage!.configurationHash;
    packet.baseline.flows[0].source_id = "unknown";
    expect(errors(await inspect(packet))).toContainEqual(expect.objectContaining({ path: "baseline.flows[0]" }));
    packet.baseline.flows[0].source_id = "src-cash";
    packet.baseline.movement_cost_bps = 1e8;
    expect(errors(await inspect(packet))).toContainEqual(expect.objectContaining({ path: "baseline.movement_cost_bps" }));
  });

  it("rejects duplicate JSON keys and unsupported packet versions", async () => {
    const packet = JSON.stringify(fixture());
    const duplicate = packet.replace('"export_id":"fictional-export-001"', '"export_id":"fictional-export-001","export_id":"other"');
    expect(errors(await preflightProductionShape(duplicate))).toContainEqual(expect.objectContaining({ path: "packet", message: expect.stringContaining("Duplicate JSON key") }));
    expect(errors(await preflightProductionShape(packet.replace('"sxu-source-map/1"', '"sxu-source-map/2"')))).toContainEqual(expect.objectContaining({ path: "schema_version" }));
  });
});
