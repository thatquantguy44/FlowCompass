import { describe, expect, it } from "vitest";
import { createDemoConfiguration } from "./sourcesUsesDemoPacks";
import {
  COST_RESILIENCE_DEMO_VERSION,
  createCostResilienceContext,
  identifyCostResilienceContext,
  matchingCostResilienceVariant,
} from "./sourcesUsesCostResilienceDemo";

describe("fictional cost-of-resilience companion analytics", () => {
  it("binds declared maturity evidence to an unchanged lower-cost or resilient book", async () => {
    const base = createDemoConfiguration("cost-resilience", "base");
    const stress = createDemoConfiguration("cost-resilience", "stress");
    expect(COST_RESILIENCE_DEMO_VERSION).toBe("sxu-cost-resilience-demo/1");
    expect(await matchingCostResilienceVariant(base)).toBe("base");
    expect(await matchingCostResilienceVariant(stress)).toBe("stress");

    const complete = await createCostResilienceContext(base, "complete");
    expect(complete.sources.find(row => row.source_id === "SHORT_TERM_LINE")?.maturity_date).toBe("2026-11-28");
    expect(complete.sources.find(row => row.source_id === "TERM_FACILITY")?.counterparty).toBe("Fictional term lender");
    expect(await identifyCostResilienceContext(base, JSON.stringify(complete))).toBe("complete");

    const missing = await createCostResilienceContext(base, "missing");
    expect(missing.sources.find(row => row.source_id === "SHORT_TERM_LINE")?.maturity_date).toBeNull();
    expect(await identifyCostResilienceContext(base, JSON.stringify(missing))).toBe("missing");

    const edited = structuredClone(base);
    edited.sources[0].amount += 1;
    expect(await matchingCostResilienceVariant(edited)).toBeNull();
    await expect(createCostResilienceContext(edited, "complete")).rejects.toThrow(/unchanged SIM/i);
  });
});
