import { timestampMicros } from "./sourcesUsesDates";

/** One complete imported book revision. Clocks and origin remain supplied claims. */
export interface TemporalSnapshot<T> {
  snapshot_id: string;
  source: string;
  effective_at: string;
  captured_at: string;
  expires_at: string | null;
  payload: T;
}

export type PointInTimeSelection<T> =
  | { status: "SELECTED"; snapshot: TemporalSnapshot<T>; excluded_later: string[] }
  | { status: "GAP"; excluded_later: string[] }
  | { status: "CONFLICT"; snapshot_ids: string[]; excluded_later: string[] }
  | { status: "INVALID"; reason: string; excluded_later: string[] };

/** Select by business-effective and knowledge clocks without consulting today's book. */
export function selectPointInTime<T>(history: readonly TemporalSnapshot<T>[], decisionAt: string, knownAt: string): PointInTimeSelection<T> {
  let decision: bigint, known: bigint;
  try {
    decision = timestampMicros(decisionAt);
    known = timestampMicros(knownAt);
  } catch { return { status: "INVALID", reason: "Invalid replay timestamp.", excluded_later: [] }; }
  if (known < decision) return { status: "INVALID", reason: "Knowledge cutoff precedes decision time.", excluded_later: [] };

  const ids = new Set<string>();
  const eligible: { snapshot: TemporalSnapshot<T>; effective: bigint; captured: bigint; expires: bigint | null }[] = [];
  const excluded: string[] = [];
  for (const snapshot of history) {
    if (!snapshot || typeof snapshot.snapshot_id !== "string" || !snapshot.snapshot_id.trim() || ids.has(snapshot.snapshot_id)) {
      return { status: "INVALID", reason: "Missing or duplicate snapshot ID.", excluded_later: [] };
    }
    if (typeof snapshot.source !== "string" || !snapshot.source.trim()) return { status: "INVALID", reason: `Missing source for ${snapshot.snapshot_id}.`, excluded_later: [] };
    ids.add(snapshot.snapshot_id);
    let effective: bigint, captured: bigint, expires: bigint | null;
    try {
      effective = timestampMicros(snapshot.effective_at);
      captured = timestampMicros(snapshot.captured_at);
      expires = snapshot.expires_at === null ? null : timestampMicros(snapshot.expires_at);
    } catch { return { status: "INVALID", reason: `Invalid timestamp in ${snapshot.snapshot_id}.`, excluded_later: [] }; }
    if (expires !== null && expires <= effective) return { status: "INVALID", reason: `Invalid interval in ${snapshot.snapshot_id}.`, excluded_later: [] };
    if (effective > decision) continue;
    if (captured > known) excluded.push(snapshot.snapshot_id);
    else eligible.push({ snapshot, effective, captured, expires });
  }
  excluded.sort();
  if (!eligible.length) return { status: "GAP", excluded_later: excluded };
  eligible.sort((a, b) => a.effective > b.effective ? -1 : a.effective < b.effective ? 1 : a.captured > b.captured ? -1 : a.captured < b.captured ? 1 : 0);
  const best = eligible[0];
  const tied = eligible.filter(row => row.effective === best.effective && row.captured === best.captured);
  if (tied.length > 1) return { status: "CONFLICT", snapshot_ids: tied.map(row => row.snapshot.snapshot_id).sort(), excluded_later: excluded };
  if (best.expires !== null && best.expires <= decision) return { status: "GAP", excluded_later: excluded };
  return { status: "SELECTED", snapshot: best.snapshot, excluded_later: excluded };
}
