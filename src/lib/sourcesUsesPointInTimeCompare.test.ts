import { describe, expect, it } from "vitest";
import { comparePointInTimeReplays, type ComparableReplay } from "./sourcesUsesPointInTimeCompare";

const at = "2026-11-16T12:00:00Z";
const baseline: ComparableReplay = {
  decision_at: at, known_at: at, snapshot_hash: "a".repeat(64), selection_hash: "b".repeat(64),
  solve: {
    request: { api_schema_version: "1.0.0", currency: "USD", configuration: { uses: [{ id: "U1", policy: "soft", priority_tier: 1, shortfall_penalty_bps: 1000 }] } },
    result: { api_schema_version: "1.0.0", model_version: "sxu-continuous-lp/1", currency: "USD", status: "optimal", verified: true,
      totals: { coverage: 90, demand: 100, shortfall: 10, objective_annual: 1.1 },
      flows: [{ source_id: "S1", use_id: "U1", nominal: 100, coverage: 90 }] },
  },
};
const restated: ComparableReplay = {
  ...baseline, known_at: "2026-11-17T12:00:00Z", snapshot_hash: "c".repeat(64), selection_hash: "d".repeat(64),
  solve: { ...baseline.solve, result: { ...baseline.solve.result,
    totals: { coverage: 95, demand: 100, shortfall: 5, objective_annual: 1.2 },
    flows: [{ source_id: "S2", use_id: "U1", nominal: 41, coverage: 41 }, { source_id: "S1", use_id: "U1", nominal: 60, coverage: 54 }],
  } },
};

describe("SXU as-known versus restated comparison", () => {
  it("reports signed exact changes and stable flow rows for two verified replays", () => {
    expect(comparePointInTimeReplays(baseline, restated)).toMatchObject({
      status: "COMPARABLE", schema_version: "sxu-pit-comparison/1", decision_at: at,
      baseline_selection_hash: baseline.selection_hash, restated_selection_hash: restated.selection_hash,
      amount_unit: "native_currency", objective_horizon: "annual", currency: "USD",
      totals: { coverage: { baseline: 90, restated: 95, change: "5" }, shortfall: { baseline: 10, restated: 5, change: "-5" }, objective_annual: { baseline: 1.1, restated: 1.2, change: "0.1" } },
      flows: [
        { source_id: "S1", use_id: "U1", baseline_nominal: 100, restated_nominal: 60, change_nominal: "-40" },
        { source_id: "S2", use_id: "U1", baseline_nominal: 0, restated_nominal: 41, change_nominal: "41" },
      ],
    });
  });

  it("rejects different decisions, wrong cutoffs and unverified allocations", () => {
    expect(comparePointInTimeReplays({ ...baseline, known_at: "2026-11-16T12:00:01Z" }, restated)).toMatchObject({ status: "UNAVAILABLE", reason: expect.stringMatching(/as-known/) });
    expect(comparePointInTimeReplays(baseline, { ...restated, decision_at: "2026-11-17T12:00:00Z" })).toMatchObject({ status: "UNAVAILABLE", reason: expect.stringMatching(/decision time/) });
    expect(comparePointInTimeReplays(baseline, { ...restated, known_at: at })).toMatchObject({ status: "UNAVAILABLE", reason: expect.stringMatching(/later/) });
    const unverified = { ...restated, solve: { ...restated.solve, result: { ...restated.solve.result, verified: false } } };
    expect(comparePointInTimeReplays(baseline, unverified)).toMatchObject({ status: "UNAVAILABLE", reason: expect.stringMatching(/verified optimal/) });
  });

  it("blocks changes in currency, model or objective rules", () => {
    expect(comparePointInTimeReplays(baseline, { ...restated, solve: { ...restated.solve, result: { ...restated.solve.result, currency: "EUR" } } })).toMatchObject({ status: "UNAVAILABLE", reason: expect.stringMatching(/currenc/) });
    expect(comparePointInTimeReplays(baseline, { ...restated, solve: { ...restated.solve, result: { ...restated.solve.result, model_version: "sxu-continuous-lp/2" } } })).toMatchObject({ status: "UNAVAILABLE", reason: expect.stringMatching(/model/) });
    expect(comparePointInTimeReplays(baseline, { ...restated, solve: { ...restated.solve, request: { ...restated.solve.request, configuration: { uses: [{ id: "U1", policy: "hard", priority_tier: 1, shortfall_penalty_bps: 1000 }] } } } })).toMatchObject({ status: "UNAVAILABLE", reason: expect.stringMatching(/objective/) });
  });

  it("compares matching v2 lane-cost contracts at offset-equivalent decision instants", () => {
    const v2 = (replay: ComparableReplay): ComparableReplay => ({
      ...replay,
      solve: {
        request: { ...replay.solve.request, api_schema_version: "2.0.0" },
        result: { ...replay.solve.result, api_schema_version: "2.0.0", model_version: "sxu-continuous-lp/2" },
      },
    });
    expect(comparePointInTimeReplays(v2({ ...baseline, decision_at: "2026-11-16T13:00:00+01:00" }), v2(restated))).toMatchObject({
      status: "COMPARABLE", model_version: "sxu-continuous-lp/2", currency: "USD",
    });
  });
});
