import { describe, expect, it } from "vitest";
import { diffPointInTimeInputs } from "./sourcesUsesPointInTimeInputChanges";

const known = {
  sources: [{ id: "S1", amount: 100, costBps: 20, haircutPct: 5 }],
  uses: [{ id: "U1", amount: 90, policy: "hard", priorityTier: 1, shortfallPenaltyBps: 1000 }],
  compatibility: [{ sourceId: "S1", useId: "U1", status: "allowed" }],
  laneCosts: [] as { sourceId: string; useId: string; costBps: number }[],
};

describe("SXU historical input change ledger", () => {
  it("lists changed capacity, rate, obligation, eligibility and lane cost without a causal claim", () => {
    const revised = {
      sources: [{ id: "S1", amount: 120, costBps: 25, haircutPct: 8 }],
      uses: [{ id: "U1", amount: 95, policy: "hard", priorityTier: 1, shortfallPenaltyBps: 1000 }],
      compatibility: [{ sourceId: "S1", useId: "U1", status: "denied" }],
      laneCosts: [{ sourceId: "S1", useId: "U1", costBps: 0 }],
    };
    expect(diffPointInTimeInputs(known, revised)).toEqual([
      { kind: "compatibility", source_id: "S1", use_id: "U1", field: "status", as_known: "allowed", restated: "denied" },
      { kind: "lane_cost", source_id: "S1", use_id: "U1", field: "cost_bps", as_known: null, restated: 0 },
      { kind: "source", source_id: "S1", use_id: null, field: "amount", as_known: 100, restated: 120 },
      { kind: "source", source_id: "S1", use_id: null, field: "cost_bps", as_known: 20, restated: 25 },
      { kind: "source", source_id: "S1", use_id: null, field: "haircut_pct", as_known: 5, restated: 8 },
      { kind: "use", source_id: null, use_id: "U1", field: "amount", as_known: 90, restated: 95 },
    ]);
  });

  it("keeps added and removed records explicit and ignores row order", () => {
    const before = { ...known, sources: [...known.sources, { id: "S2", amount: 30, costBps: 10, haircutPct: 0 }] };
    const after = { ...known, sources: [{ id: "S3", amount: 40, costBps: 12, haircutPct: 2 }, ...known.sources] };
    const rows = diffPointInTimeInputs(before, after);
    expect(rows).toContainEqual({ kind: "source", source_id: "S2", use_id: null, field: "amount", as_known: 30, restated: null });
    expect(rows).toContainEqual({ kind: "source", source_id: "S3", use_id: null, field: "amount", as_known: null, restated: 40 });
    expect(diffPointInTimeInputs({ ...before, sources: [...before.sources].reverse() }, { ...after, sources: [...after.sources].reverse() })).toEqual(rows);
  });
});
