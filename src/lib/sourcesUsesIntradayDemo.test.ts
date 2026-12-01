import { describe, expect, it } from "vitest";
import { createDemoConfiguration } from "./sourcesUsesDemoPacks";
import { createIntradaySettlementTiming, matchingDemoEvidenceVariant } from "./sourcesUsesDemoEvidence";
import { evaluateIntraday } from "./sourcesUsesIntraday";
import { workspaceRequest } from "./sourcesUsesClient";
import type { SolveRequest } from "./sourcesUsesContract";
import vectors from "../../contracts/sources_uses/fixtures/intraday-demo-vectors.json";

describe("AC-002/AC-003 intraday settlement demonstration", () => {
  it.each(["base", "stress"] as const)("reconciles %s deadline coverage to a verified amount solve", async variant => {
    const book = createDemoConfiguration("intraday-settlement", variant);
    const vector = vectors.find(row => row.variant === variant)!;
    const request = await workspaceRequest(book, true);
    expect(request).toEqual(vector.request);
    const timing = await createIntradaySettlementTiming(book, "complete");
    const report = await evaluateIntraday(request, vector.result, timing);
    expect(report.status).toBe("COMPLETE");
    expect(report.timely_coverage).toBe(variant === "base");
    expect(report.contains_sim).toBe(true);
    expect(report.origin_authenticated).toBe(false);
    expect(report.deadlines.find(row => row.use_id === "PAYROLL")).toMatchObject({timely:60, late:0, deadline_gap:0, missed:false});
    expect(report.deadlines.find(row => row.use_id === "SETTLEMENT")).toMatchObject({timely:variant === "base" ? 80 : 0, late:variant === "base" ? 0 : 80, deadline_gap:variant === "base" ? 0 : 80, missed:variant === "stress"});
    for (const row of report.deadlines) {
      expect(row.timely + row.late + row.blocked + row.unallocated).toBeCloseTo(row.demand);
      expect(row.deadline_gap).toBeCloseTo(row.late + row.blocked + row.unallocated);
    }
    const missing = await evaluateIntraday(request, vector.result, await createIntradaySettlementTiming(book, "missing"));
    expect(missing.status).toBe("INCOMPLETE");
    expect(missing.deadlines).toEqual([]);
    expect(missing.timely_coverage).toBeNull();
    await expect(evaluateIntraday(request, vector.result, await createIntradaySettlementTiming(book, "stale"))).rejects.toThrow(/match/);
    timing.sources.reverse(); timing.uses.reverse();
    const reordered = await evaluateIntraday(request, vector.result, timing);
    expect(reordered.timing_hash).toBe(report.timing_hash);
    expect(reordered.deadlines).toEqual(report.deadlines);
  });

  it("withholds companion evidence for failure, edited, non-SIM or unrelated books", async () => {
    for (const book of [createDemoConfiguration("intraday-settlement", "failure"), createDemoConfiguration("payment-day-triage", "base")]) {
      await expect(createIntradaySettlementTiming(book, "complete")).rejects.toThrow(/unchanged SIM/);
    }
    const book = createDemoConfiguration("intraday-settlement", "base");
    book.sources[0].amount += 1;
    expect(await matchingDemoEvidenceVariant(book, "intraday-settlement")).toBeNull();
    await expect(createIntradaySettlementTiming(book, "complete")).rejects.toThrow();
    const nonSim = createDemoConfiguration("intraday-settlement", "base");
    nonSim.sources[0].provenance = "user_input";
    expect(await matchingDemoEvidenceVariant(nonSim, "intraday-settlement")).toBeNull();
  });

  it("separates blocked coverage from late arrivals and credits same-instant funding", async () => {
    const book = createDemoConfiguration("intraday-settlement", "stress");
    const vector = vectors.find(row => row.variant === "stress")!;
    const timing = await createIntradaySettlementTiming(book, "complete");
    timing.sources.find(row => row.source_id === "SETTLEMENT_LINE")!.calendar = "CLOSED";
    const blocked = await evaluateIntraday(vector.request as SolveRequest, vector.result, timing);
    expect(blocked.deadlines.find(row => row.use_id === "SETTLEMENT")).toMatchObject({timely:0, late:0, blocked:80, deadline_gap:80});
    const source = timing.sources.find(row => row.source_id === "SETTLEMENT_LINE")!;
    source.calendar = "OPEN"; source.available_at = "2026-11-27T12:00:00Z"; source.time_to_cash_minutes = 180;
    const exact = await evaluateIntraday(vector.request as SolveRequest, vector.result, timing);
    expect(exact.timely_coverage).toBe(true);
    expect(exact.deadlines.find(row => row.use_id === "SETTLEMENT")).toMatchObject({timely:80, late:0, blocked:0, missed:false});
  });
});
