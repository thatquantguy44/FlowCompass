import { describe, expect, it } from "vitest";
import { createEmptyConfiguration, createSource, createUse, type SourcesUsesConfiguration } from "@/data/sourcesUses";
import { canonicalHash } from "./sourcesUsesContract";
import { evaluatePointInTimeEvidence, type PointInTimeEvidencePacket } from "./sourcesUsesPointInTimeEvidence";
import type { TemporalSnapshot } from "./sourcesUsesPointInTime";

const decision = "2026-11-16T12:00:00Z", later = "2026-11-17T12:00:00Z";
const book: SourcesUsesConfiguration = {
  ...createEmptyConfiguration("Historical test"),
  sources: [{ ...createSource(), id: "S1", label: "Funding", category: "Cash", amount: 100 }],
  uses: [{ ...createUse(), id: "U1", label: "Margin", category: "CCP", amount: 90 }],
  compatibility: [{ sourceId: "S1", useId: "U1", status: "allowed", note: "Declared" }],
};
const snapshot: TemporalSnapshot<SourcesUsesConfiguration> = { snapshot_id: "book-1", source: "Supplied ledger", effective_at: "2026-11-16T08:00:00Z", captured_at: "2026-11-16T08:01:00Z", expires_at: null, payload: book };
const claim = { origin: "Supplied ledger", effective_at: "2026-11-16T08:00:00Z", captured_at: "2026-11-16T08:01:00Z", expires_at: "2026-11-18T00:00:00Z", reconciliation: "RECONCILED" as const, provenance: "user_input" as const };
type Revision = PointInTimeEvidencePacket["revisions"][number];
const revision = (field: Revision["field"], id: string): Revision => ({ snapshot_id: id, source: "Supplied ledger", effective_at: claim.effective_at, captured_at: claim.captured_at, expires_at: null, field, source_id: field === "obligation" ? null : "S1", use_id: field === "capacity" || field === "rate" ? null : "U1", payload: claim });
async function packet(): Promise<PointInTimeEvidencePacket> { return { schema_version: "sxu-pit-evidence/1", snapshot_hash: await canonicalHash(snapshot), revisions: [revision("capacity", "cap"), revision("rate", "rate"), revision("obligation", "use"), revision("compatibility", "rule")] }; }

describe("SXU point-in-time evidence selection", () => {
  it("binds a complete claimed evidence ledger to the selected book and both clocks", async () => {
    const report = await evaluatePointInTimeEvidence(snapshot, decision, decision, await packet());
    expect(report.status).toBe("ALL_REPORTED_ORIGIN_UNVERIFIED");
    expect(report.rows).toHaveLength(4);
    expect(report.rows.map(row => row.status)).toEqual(["REPORTED", "REPORTED", "REPORTED", "REPORTED"]);
    expect(report.packet_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("excludes late revisions as known then and admits them only in a restatement", async () => {
    const value = await packet();
    value.revisions.push({ ...revision("rate", "late-rate"), captured_at: "2026-11-17T08:00:00Z", payload: { ...claim, captured_at: "2026-11-17T08:00:00Z" } });
    const known = await evaluatePointInTimeEvidence(snapshot, decision, decision, value);
    expect(known.status).toBe("ALL_REPORTED_ORIGIN_UNVERIFIED");
    expect(known.rows.find(row => row.field === "rate")?.revision_id).toBe("rate");
    expect(known.rows.find(row => row.field === "rate")?.excluded_later).toEqual(["late-rate"]);
    const restated = await evaluatePointInTimeEvidence(snapshot, decision, later, value);
    expect(restated.rows.find(row => row.field === "rate")?.revision_id).toBe("late-rate");
    expect(restated.status).toBe("ALL_REPORTED_ORIGIN_UNVERIFIED");
  });

  it("reports gaps, expired claims and conflicting revisions without falling back", async () => {
    const missing = await packet(); missing.revisions = missing.revisions.filter(row => row.field !== "rate");
    expect((await evaluatePointInTimeEvidence(snapshot, decision, decision, missing)).rows.find(row => row.field === "rate")?.status).toBe("GAP");
    const expired = await packet(); expired.revisions[0] = { ...expired.revisions[0], payload: { ...claim, expires_at: decision } };
    expect((await evaluatePointInTimeEvidence(snapshot, decision, decision, expired)).rows[0].status).toBe("EXPIRED");
    const conflict = await packet(); conflict.revisions.push({ ...revision("capacity", "cap-2") });
    expect((await evaluatePointInTimeEvidence(snapshot, decision, decision, conflict)).rows[0].status).toBe("CONFLICT");
  });

  it("rejects mismatched books, unknown references and impossible source clocks", async () => {
    const wrong = await packet(); wrong.snapshot_hash = "0".repeat(64);
    expect((await evaluatePointInTimeEvidence(snapshot, decision, decision, wrong)).status).toBe("SNAPSHOT_MISMATCH");
    const unknown = await packet(); unknown.revisions[0].source_id = "UNKNOWN";
    await expect(evaluatePointInTimeEvidence(snapshot, decision, decision, unknown)).rejects.toThrow(/reference/i);
    const impossible = await packet(); impossible.revisions[0].payload = { ...claim, captured_at: later };
    expect((await evaluatePointInTimeEvidence(snapshot, decision, later, impossible)).rows[0].status).toBe("CONFLICT");
    await expect(evaluatePointInTimeEvidence(snapshot, "2026-11-16T07:00:00Z", decision, await packet())).rejects.toThrow(/unavailable/i);
  });
});
