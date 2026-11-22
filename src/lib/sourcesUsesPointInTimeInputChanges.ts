/** Selected configuration fields only; this ledger does not attribute causes. */
export interface InputChangeBook {
  sources: { id: string; amount: number; costBps: number; haircutPct: number }[];
  uses: { id: string; amount: number; policy: string; priorityTier: number; shortfallPenaltyBps: number }[];
  compatibility: { sourceId: string; useId: string; status: string }[];
  laneCosts?: { sourceId: string; useId: string; costBps: number }[];
}
type Kind = "source" | "use" | "compatibility" | "lane_cost";
type Value = string | number | null;
interface TrackedRow { kind: Kind; source_id: string | null; use_id: string | null; values: Record<string, Value> }
export interface InputChange { kind: Kind; source_id: string | null; use_id: string | null; field: string; as_known: Value; restated: Value }

function tracked(book: InputChangeBook): TrackedRow[] {
  return [
    ...book.sources.map(row => ({ kind: "source" as const, source_id: row.id, use_id: null, values: { amount: row.amount, cost_bps: row.costBps, haircut_pct: row.haircutPct } })),
    ...book.uses.map(row => ({ kind: "use" as const, source_id: null, use_id: row.id, values: { amount: row.amount, policy: row.policy, priority_tier: row.priorityTier, shortfall_penalty_bps: row.shortfallPenaltyBps } })),
    ...book.compatibility.map(row => ({ kind: "compatibility" as const, source_id: row.sourceId, use_id: row.useId, values: { status: row.status } })),
    ...(book.laneCosts ?? []).map(row => ({ kind: "lane_cost" as const, source_id: row.sourceId, use_id: row.useId, values: { cost_bps: row.costBps } })),
  ];
}
const key = (row: TrackedRow) => JSON.stringify([row.kind, row.source_id, row.use_id]);
const byText = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

/** Compare imported books by stable record IDs, preserving absent versus zero. */
export function diffPointInTimeInputs(asKnown: InputChangeBook, restated: InputChangeBook): InputChange[] {
  const oldRows = new Map(tracked(asKnown).map(row => [key(row), row]));
  const newRows = new Map(tracked(restated).map(row => [key(row), row]));
  const changes: InputChange[] = [];
  for (const id of new Set([...oldRows.keys(), ...newRows.keys()])) {
    const before = oldRows.get(id), after = newRows.get(id), row = before ?? after!;
    for (const field of new Set([...Object.keys(before?.values ?? {}), ...Object.keys(after?.values ?? {})])) {
      const as_known = before?.values[field] ?? null, restated = after?.values[field] ?? null;
      if (as_known !== restated) changes.push({ kind: row.kind, source_id: row.source_id, use_id: row.use_id, field, as_known, restated });
    }
  }
  return changes.sort((a, b) => byText(a.kind, b.kind) || byText(a.source_id ?? "", b.source_id ?? "") || byText(a.use_id ?? "", b.use_id ?? "") || byText(a.field, b.field));
}
