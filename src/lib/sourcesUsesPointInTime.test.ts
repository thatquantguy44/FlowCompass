import { describe, expect, it } from "vitest";
import { selectPointInTime, type TemporalSnapshot } from "./sourcesUsesPointInTime";

const first: TemporalSnapshot<string> = {
  snapshot_id: "first", source: "Test ledger", effective_at: "2026-11-16T08:00:00Z", captured_at: "2026-11-16T08:01:00Z", expires_at: null, payload: "original",
};
const correction: TemporalSnapshot<string> = {
  snapshot_id: "correction", source: "Test ledger", effective_at: first.effective_at, captured_at: "2026-11-17T08:00:00Z", expires_at: null, payload: "revised",
};
const at = "2026-11-16T12:00:00Z";

describe("SXU two-clock complete-snapshot selection", () => {
  it("keeps a late correction out of the as-known view and admits it when explicitly restated", () => {
    const history = [correction, first];
    expect(selectPointInTime(history, at, at)).toMatchObject({ status: "SELECTED", snapshot: first, excluded_later: ["correction"] });
    expect(selectPointInTime(history, at, "2026-11-17T12:00:00Z")).toMatchObject({ status: "SELECTED", snapshot: correction, excluded_later: [] });
  });

  it("selects the latest effective complete book regardless of input order", () => {
    const next = { ...first, snapshot_id: "next", effective_at: "2026-11-16T10:00:00Z", captured_at: "2026-11-16T09:00:00Z", payload: "scheduled" };
    const future = { ...first, snapshot_id: "future", effective_at: "2026-11-16T13:00:00Z", payload: "future" };
    for (const history of [[first, next, future], [future, next, first]]) {
      expect(selectPointInTime(history, at, at)).toMatchObject({ status: "SELECTED", snapshot: next });
    }
  });

  it("treats expired history and missing history as gaps", () => {
    expect(selectPointInTime([], at, at).status).toBe("GAP");
    expect(selectPointInTime([{ ...first, expires_at: at }], at, at).status).toBe("GAP");
    const superseding = { ...first, snapshot_id: "superseding", effective_at: "2026-11-16T10:00:00Z", expires_at: "2026-11-16T11:00:00Z" };
    expect(selectPointInTime([first, superseding], at, at).status).toBe("GAP");
  });

  it("rejects tied clocks, duplicate IDs, invalid intervals and a cutoff before decision time", () => {
    const tied = { ...first, snapshot_id: "other", payload: "ambiguous" };
    expect(selectPointInTime([first, tied], at, at).status).toBe("CONFLICT");
    expect(selectPointInTime([first, first], at, at).status).toBe("INVALID");
    expect(selectPointInTime([{ ...first, expires_at: first.effective_at }], at, at).status).toBe("INVALID");
    expect(selectPointInTime([first], at, "2026-11-16T11:59:59Z").status).toBe("INVALID");
    expect(selectPointInTime([first], "2026-02-30T12:00:00Z", at).status).toBe("INVALID");
  });

  it("compares offset-equivalent instants at microsecond precision", () => {
    const equivalent = { ...first, effective_at: "2026-11-16T09:00:00+01:00", captured_at: "2026-11-16T08:01:00.000001Z" };
    expect(selectPointInTime([equivalent], "2026-11-16T08:00:00Z", "2026-11-16T08:01:00Z").status).toBe("GAP");
    expect(selectPointInTime([equivalent], "2026-11-16T08:00:00Z", "2026-11-16T08:01:00.000001Z")).toMatchObject({ status: "SELECTED", snapshot: equivalent });
    expect(selectPointInTime([equivalent], at, at)).toMatchObject({ status: "SELECTED", snapshot: equivalent });
  });
});
