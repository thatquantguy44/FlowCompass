import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { canonicalHash } from "./sourcesUsesContract";
import type { SourceEvidence } from "./sourcesUsesAnalysis";
import { timestampMicros } from "./sourcesUsesDates";
import { selectPointInTime, type TemporalSnapshot } from "./sourcesUsesPointInTime";

export type EvidenceField = "capacity" | "rate" | "obligation" | "compatibility";
export interface EvidenceRevision extends TemporalSnapshot<SourceEvidence | null> {
  field: EvidenceField;
  source_id: string | null;
  use_id: string | null;
}
export interface PointInTimeEvidencePacket {
  schema_version: "sxu-pit-evidence/1";
  snapshot_hash: string;
  revisions: EvidenceRevision[];
}
export type EvidenceRowStatus = "REPORTED" | "GAP" | "CONFLICT" | "MISSING" | "FUTURE" | "EXPIRED" | "UNRECONCILED" | "SIM";
export interface EvidenceSelectionRow {
  field: EvidenceField;
  source_id: string | null;
  use_id: string | null;
  revision_id: string | null;
  status: EvidenceRowStatus;
  excluded_later: string[];
  evidence: SourceEvidence | null;
}

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const exact = (value: Record<string, unknown>, keys: string[]) => Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const id = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 128 && value.trim() === value;
function optionalStamp(value: unknown): value is string | null {
  if (value === null) return true;
  if (typeof value !== "string") return false;
  try { timestampMicros(value); return true; } catch { return false; }
}
const ref = (field: EvidenceField, source: string | null, use: string | null) => JSON.stringify([field, source, use]);

/** Validate the imported envelope and every revision before using any subset. */
export function assertPointInTimeEvidencePacket(value: unknown): asserts value is PointInTimeEvidencePacket {
  if (!record(value) || !exact(value, ["schema_version", "snapshot_hash", "revisions"]) || value.schema_version !== "sxu-pit-evidence/1" || typeof value.snapshot_hash !== "string" || !/^[0-9a-f]{64}$/.test(value.snapshot_hash) || !Array.isArray(value.revisions) || value.revisions.length > 2000) throw new Error("Invalid sxu-pit-evidence/1 packet.");
  const ids = new Set<string>();
  for (const entry of value.revisions) {
    if (!record(entry) || !exact(entry, ["snapshot_id", "source", "effective_at", "captured_at", "expires_at", "payload", "field", "source_id", "use_id"]) || !id(entry.snapshot_id) || ids.has(entry.snapshot_id) || !id(entry.source) || !["capacity", "rate", "obligation", "compatibility"].includes(entry.field as string) || !optionalStamp(entry.effective_at) || entry.effective_at === null || !optionalStamp(entry.captured_at) || entry.captured_at === null || !optionalStamp(entry.expires_at)) throw new Error("Invalid point-in-time evidence revision.");
    ids.add(entry.snapshot_id);
    const field = entry.field as EvidenceField;
    if ((field === "capacity" || field === "rate") ? !id(entry.source_id) || entry.use_id !== null : field === "obligation" ? entry.source_id !== null || !id(entry.use_id) : !id(entry.source_id) || !id(entry.use_id)) throw new Error("Invalid point-in-time evidence reference.");
    if (entry.expires_at !== null && timestampMicros(entry.expires_at as string) <= timestampMicros(entry.effective_at as string)) throw new Error("Invalid point-in-time evidence interval.");
    const claim = entry.payload;
    if (claim === null) continue;
    if (!record(claim) || !exact(claim, ["origin", "effective_at", "captured_at", "expires_at", "reconciliation", "provenance"]) || (claim.origin !== null && !id(claim.origin)) || !optionalStamp(claim.effective_at) || !optionalStamp(claim.captured_at) || !optionalStamp(claim.expires_at) || !["RECONCILED", "UNRECONCILED", "CONFLICT", "MISSING"].includes(claim.reconciliation as string) || !["user_input", "warehouse", "provider", "sim"].includes(claim.provenance as string)) throw new Error("Invalid point-in-time evidence claim.");
  }
}

function claimStatus(claim: SourceEvidence | null, revision: EvidenceRevision, decision: bigint, known: bigint): EvidenceRowStatus {
  if (!claim) return "MISSING";
  if (claim.reconciliation === "CONFLICT") return "CONFLICT";
  if (claim.origin === null || claim.effective_at === null || claim.captured_at === null || claim.reconciliation === "MISSING") return "MISSING";
  const effective = timestampMicros(claim.effective_at), captured = timestampMicros(claim.captured_at), expires = claim.expires_at === null ? null : timestampMicros(claim.expires_at);
  if ((expires !== null && expires <= effective) || captured > timestampMicros(revision.captured_at)) return "CONFLICT";
  if (effective > decision || captured > known) return "FUTURE";
  if (expires !== null && expires <= decision) return "EXPIRED";
  if (claim.provenance === "sim") return "SIM";
  if (claim.reconciliation !== "RECONCILED") return "UNRECONCILED";
  return "REPORTED";
}

/** Reconstruct a source-by-source evidence ledger for the selected complete book. */
export async function evaluatePointInTimeEvidence(snapshot: TemporalSnapshot<SourcesUsesConfiguration>, decisionAt: string, knownAt: string, packet: unknown) {
  assertPointInTimeEvidencePacket(packet);
  if (selectPointInTime([snapshot], decisionAt, knownAt).status !== "SELECTED") throw new Error("The funding book is unavailable at the selected clocks.");
  const snapshotHash = await canonicalHash(snapshot), packetHash = await canonicalHash(packet);
  if (packet.snapshot_hash !== snapshotHash) return { status: "SNAPSHOT_MISMATCH" as const, rows: [] as EvidenceSelectionRow[], packet_hash: packetHash };
  const decision = timestampMicros(decisionAt), known = timestampMicros(knownAt);
  if (known < decision) throw new Error("Knowledge cutoff precedes decision time.");
  const book = snapshot.payload;
  const expected: { field: EvidenceField; source_id: string | null; use_id: string | null }[] = [
    ...book.sources.flatMap(source => ([{ field: "capacity" as const, source_id: source.id, use_id: null }, { field: "rate" as const, source_id: source.id, use_id: null }])),
    ...book.uses.map(use => ({ field: "obligation" as const, source_id: null, use_id: use.id })),
    ...book.compatibility.map(rule => ({ field: "compatibility" as const, source_id: rule.sourceId, use_id: rule.useId })),
  ];
  const expectedKeys = new Set(expected.map(row => ref(row.field, row.source_id, row.use_id)));
  if (packet.revisions.some(row => !expectedKeys.has(ref(row.field, row.source_id, row.use_id)))) throw new Error("Unknown point-in-time evidence reference.");
  const rows: EvidenceSelectionRow[] = expected.map(row => {
    const history = packet.revisions.filter(item => item.field === row.field && item.source_id === row.source_id && item.use_id === row.use_id);
    const selected = selectPointInTime(history, decisionAt, knownAt);
    const base = { ...row, excluded_later: selected.excluded_later };
    if (selected.status === "INVALID") throw new Error(selected.reason);
    if (selected.status === "CONFLICT") return { ...base, revision_id: null, status: "CONFLICT" as const, evidence: null };
    if (selected.status === "GAP") return { ...base, revision_id: null, status: "GAP" as const, evidence: null };
    return { ...base, revision_id: selected.snapshot.snapshot_id, status: claimStatus(selected.snapshot.payload, selected.snapshot as EvidenceRevision, decision, known), evidence: selected.snapshot.payload };
  });
  return { status: rows.length > 0 && rows.every(row => row.status === "REPORTED") ? "ALL_REPORTED_ORIGIN_UNVERIFIED" as const : "INCOMPLETE_OR_CONFLICTING" as const, rows, packet_hash: packetHash };
}
