import { describe, expect, it } from "vitest";
import { validateConfiguration } from "@/data/sourcesUses";
import { workspaceRequest } from "./sourcesUsesClient";
import { solveRequestHash } from "./sourcesUsesContract";
import { createDemoConfiguration, DEMO_PACKS, DEMO_PACK_VERSION } from "./sourcesUsesDemoPacks";
import expectations from "./sourcesUsesDemoExpectations.json";

describe("fictional SXU demo packs", () => {
  it("offers twelve versioned use cases with base, stress and failure choices", () => {
    expect(DEMO_PACK_VERSION).toBe("sxu-demo-packs/1");
    expect(DEMO_PACKS.map((pack) => pack.id)).toEqual([
      "daily-funding", "liquidity-contingency", "counterparty-outage", "cost-resilience", "repo-refinancing", "repo-maturity-cliff", "margin-call",
      "funding-cost", "collateral-haircut", "entity-ring-fence", "payment-day-triage", "intraday-settlement",
    ]);
    for (const pack of DEMO_PACKS) {
      expect(pack.question).toBeTruthy();
      expect(pack.nextAnalysis).toBeTruthy();
      expect(pack.assumptions.length).toBeGreaterThan(0);
      expect(pack.limits.length).toBeGreaterThan(0);
      expect(pack.variants.map((variant) => [variant.id, variant.expectedStatus])).toEqual([
        ["base", "optimal"], ["stress", "optimal"], ["failure", "infeasible"],
      ]);
    }
  });

  it("builds isolated, valid, explicitly fictional books and stable content hashes", async () => {
    for (const pack of DEMO_PACKS) {
      const hashes = new Set<string>();
      for (const variant of pack.variants) {
        const first = createDemoConfiguration(pack.id, variant.id, "demo-first");
        const second = createDemoConfiguration(pack.id, variant.id, "demo-second");
        expect(validateConfiguration(first)).toEqual([]);
        expect(first).not.toBe(second);
        expect(first.sources).not.toBe(second.sources);
        expect(first.name).toContain("SIM");
        expect(first.description).toContain(DEMO_PACK_VERSION);
        expect(first.schemaVersion).toBe(1);
        expect([...first.sources, ...first.uses].every((row) => row.currency === "USD" && row.provenance === "sim" && row.tags.includes("SIM"))).toBe(true);
        expect(first.compatibility.length).toBeGreaterThan(0);
        expect(first.compatibility.every((rule) => (rule.status === "allowed" || rule.status === "denied") && rule.provenance === "sim")).toBe(true);
        expect([...first.sources, ...first.uses].every((row) => (row.minimum ?? 0) === 0 && (row.lotSize ?? 0) === 0)).toBe(true);
        const request = await workspaceRequest(first, true);
        const repeated = await workspaceRequest(second, true);
        expect(request.configuration_hash).toBe(repeated.configuration_hash);
        hashes.add(request.configuration_hash);
        await expect(workspaceRequest(first, false)).rejects.toThrow("SIM records");
      }
      expect(hashes.size).toBe(3);
    }
  });

  it("pins every versioned variant to the reviewed service result", async () => {
    expect(expectations.schema_version).toBe("sxu-demo-expectations/1");
    expect(expectations.demo_pack_version).toBe(DEMO_PACK_VERSION);
    expect(expectations.model_version).toBe("sxu-continuous-lp/1");
    expect(expectations.entries).toHaveLength(DEMO_PACKS.reduce((total, pack) => total + pack.variants.length, 0));
    for (const pack of DEMO_PACKS) {
      for (const variant of pack.variants) {
        const entry = expectations.entries.find((row) => row.pack_id === pack.id && row.variant_id === variant.id);
        expect(entry).toBeDefined();
        expect(entry?.status).toBe(variant.expectedStatus);
        expect(entry?.verified).toBe(variant.expectedStatus === "optimal");
        expect(entry?.source_mode).toBe("SIM");
        const request = await workspaceRequest(createDemoConfiguration(pack.id, variant.id), true);
        expect(request.configuration_hash).toBe(entry?.configuration_hash);
        expect(await solveRequestHash(request)).toBe(entry?.request_hash);
        if (variant.expectedStatus === "infeasible") {
          expect(entry?.coverage).toBeNull();
          expect(entry?.demand).toBeNull();
          expect(entry?.funding_cost_annual).toBeNull();
          expect(entry?.minimum_hard_gap).toBeGreaterThan(0);
        } else {
          expect(entry?.coverage).toBeLessThanOrEqual(entry?.demand ?? Number.POSITIVE_INFINITY);
          if (entry?.coverage !== entry?.demand) {
            expect(createDemoConfiguration(pack.id, variant.id).uses.some(useRow => useRow.policy === "soft")).toBe(true);
          }
          expect(entry?.funding_cost_annual).toBeGreaterThan(0);
          expect(entry?.minimum_hard_gap).toBeNull();
        }
      }
    }
  });

  it("keeps the documented scenario changes and eligibility explicit", () => {
    const dailyFailure = createDemoConfiguration("daily-funding", "failure");
    expect(dailyFailure.sources.filter((source) => dailyFailure.compatibility.some((rule) => rule.sourceId === source.id && rule.useId === "MARGIN")).reduce((sum, source) => sum + source.amount, 0)).toBeLessThan(70);

    const liquidityBase = createDemoConfiguration("liquidity-contingency", "base");
    const liquidityStress = createDemoConfiguration("liquidity-contingency", "stress");
    const liquidityFailure = createDemoConfiguration("liquidity-contingency", "failure");
    expect(liquidityStress.sources.find(source => source.id === "OPERATING_CASH")?.amount).toBeLessThan(liquidityBase.sources.find(source => source.id === "OPERATING_CASH")!.amount);
    expect(liquidityStress.sources.find(source => source.id === "SUPPLIER_LINE")?.amount).toBeLessThan(liquidityBase.sources.find(source => source.id === "SUPPLIER_LINE")!.amount);
    expect(liquidityBase.uses.find(useRow => useRow.id === "SUPPLIER")?.policy).toBe("soft");
    expect(liquidityFailure.sources.filter(source => liquidityFailure.compatibility.some(rule => rule.sourceId === source.id && (rule.useId === "PAYROLL" || rule.useId === "TAX"))).reduce((sum, source) => sum + source.amount, 0)).toBeLessThan(100);

    const outageBase = createDemoConfiguration("counterparty-outage", "base");
    const outageStress = createDemoConfiguration("counterparty-outage", "stress");
    const outageFailure = createDemoConfiguration("counterparty-outage", "failure");
    expect(outageBase.sources.find(source => source.id === "COUNTERPARTY_LINE")?.amount).toBe(70);
    expect(outageStress.sources.find(source => source.id === "COUNTERPARTY_LINE")?.amount).toBe(0);
    expect(outageStress.uses.find(useRow => useRow.id === "SETTLEMENT")?.policy).toBe("soft");
    expect(outageFailure.sources.filter(source => outageFailure.compatibility.some(rule => rule.sourceId === source.id && (rule.useId === "PAYROLL" || rule.useId === "TAX"))).reduce((sum, source) => sum + source.amount, 0)).toBeLessThan(100);

    const resilienceBase = createDemoConfiguration("cost-resilience", "base");
    const resilienceStress = createDemoConfiguration("cost-resilience", "stress");
    const resilienceFailure = createDemoConfiguration("cost-resilience", "failure");
    expect(resilienceStress.sources.find(source => source.id === "SHORT_TERM_LINE")?.amount).toBeLessThan(resilienceBase.sources.find(source => source.id === "SHORT_TERM_LINE")!.amount);
    expect(resilienceStress.sources.find(source => source.id === "TERM_FACILITY")?.amount).toBeGreaterThan(resilienceBase.sources.find(source => source.id === "TERM_FACILITY")!.amount);
    expect(resilienceStress.sources.find(source => source.id === "TERM_FACILITY")?.costBps).toBeGreaterThan(resilienceStress.sources.find(source => source.id === "SHORT_TERM_LINE")!.costBps);
    expect(resilienceFailure.sources.reduce((sum, source) => sum + source.amount, 0)).toBeLessThan(resilienceFailure.uses.reduce((sum, useRow) => sum + useRow.amount, 0));
    expect(resilienceBase.uses.every(useRow => useRow.policy === "hard")).toBe(true);

    const repoBase = createDemoConfiguration("repo-refinancing", "base");
    const repoStress = createDemoConfiguration("repo-refinancing", "stress");
    expect(repoStress.sources.find((source) => source.id === "REPO")?.amount).toBeLessThan(repoBase.sources.find((source) => source.id === "REPO")!.amount);
    expect(repoBase.compatibility.some((rule) => rule.sourceId === "REPO" && rule.useId === "MARGIN" && rule.status === "allowed")).toBe(false);

    const cliffBase = createDemoConfiguration("repo-maturity-cliff", "base");
    const cliffStress = createDemoConfiguration("repo-maturity-cliff", "stress");
    const cliffFailure = createDemoConfiguration("repo-maturity-cliff", "failure");
    expect(cliffBase.uses.map(useRow => useRow.id)).toEqual(["SETTLEMENT", "PAYROLL"]);
    expect(cliffBase.uses.every(useRow => useRow.policy === "hard")).toBe(true);
    expect(cliffStress.sources.find(source => source.id === "REPO")?.amount).toBeLessThan(cliffBase.sources.find(source => source.id === "REPO")!.amount);
    expect(cliffStress.sources.find(source => source.id === "FACILITY")?.amount).toBeGreaterThan(cliffBase.sources.find(source => source.id === "FACILITY")!.amount);
    expect(cliffFailure.sources.reduce((sum, source) => sum + source.amount, 0)).toBeLessThan(cliffFailure.uses.reduce((sum, useRow) => sum + useRow.amount, 0));
    expect(cliffBase.compatibility).toHaveLength(cliffBase.sources.length * cliffBase.uses.length);
    expect(cliffBase.compatibility.every(rule => rule.status === "allowed")).toBe(true);

    const marginBase = createDemoConfiguration("margin-call", "base");
    const marginStress = createDemoConfiguration("margin-call", "stress");
    expect(marginStress.uses.find((use) => use.id === "MARGIN")?.amount).toBeGreaterThan(marginBase.uses.find((use) => use.id === "MARGIN")!.amount);

    const costBase = createDemoConfiguration("funding-cost", "base");
    const costStress = createDemoConfiguration("funding-cost", "stress");
    expect(costStress.sources.find((source) => source.id === "REPO")?.costBps).toBeGreaterThan(costBase.sources.find((source) => source.id === "REPO")!.costBps);

    const collateralBooks = (["base", "stress", "failure"] as const).map(variant => createDemoConfiguration("collateral-haircut", variant));
    expect(collateralBooks.map(book => book.sources.find(source => source.id === "REPO")?.haircutPct)).toEqual([10, 40, 70]);
    expect(collateralBooks.map(book => book.sources.find(source => source.id === "REPO")?.amount)).toEqual([100, 100, 100]);
    expect(collateralBooks.every(book => book.compatibility.length === book.sources.length * book.uses.length && book.compatibility.every(rule => rule.status === "allowed"))).toBe(true);
    expect(collateralBooks.map(book => book.sources.reduce((sum, source) => sum + source.amount * (1 - source.haircutPct / 100), 0))).toEqual([150, 120, 90]);

    const ringBooks = (["base", "stress", "failure"] as const).map(variant => createDemoConfiguration("entity-ring-fence", variant));
    for (const book of ringBooks) {
      expect(book.compatibility).toHaveLength(book.sources.length * book.uses.length);
      for (const source of book.sources) for (const useRow of book.uses) {
        const [rule] = book.compatibility.filter(row => row.sourceId === source.id && row.useId === useRow.id);
        expect(rule?.status).toBe(source.legalEntity === useRow.legalEntity ? "allowed" : "denied");
      }
    }
    expect(ringBooks.map(book => book.sources.filter(source => source.legalEntity === "Fictional Entity B").reduce((sum, source) => sum + source.amount, 0))).toEqual([120, 70, 40]);
    expect(ringBooks[2].sources.find(source => source.id === "A_CASH")!.amount - ringBooks[2].uses.find(useRow => useRow.id === "A_PAYMENT")!.amount).toBe(80);

    const paymentBooks = (["base", "stress", "failure"] as const).map(variant => createDemoConfiguration("payment-day-triage", variant));
    expect(paymentBooks.map(book => book.sources.find(source => source.id === "FACILITY")?.amount)).toEqual([100, 35, 30]);
    expect(paymentBooks[0].uses.filter(useRow => useRow.policy === "hard").map(useRow => useRow.id)).toEqual(["PAYROLL", "TAX", "MARGIN"]);
    expect(paymentBooks[0].uses.filter(useRow => useRow.policy === "soft").map(useRow => [useRow.id, useRow.priorityTier, useRow.shortfallPenaltyBps])).toEqual([
      ["SETTLEMENT", 2, 700], ["SUPPLIER", 3, 400],
    ]);
    expect(paymentBooks[1].sources.find(source => source.id === "CASH")?.amount).toBe(95);
    expect(paymentBooks[2].sources.filter(source => paymentBooks[2].compatibility.some(rule => rule.sourceId === source.id && rule.useId === "PAYROLL" && rule.status === "allowed")).reduce((sum, source) => sum + source.amount, 0)).toBe(70);
  });

  it("rejects unknown pack and variant IDs", () => {
    expect(() => createDemoConfiguration("unknown", "base")).toThrow("Unknown fictional demo");
    expect(() => createDemoConfiguration("daily-funding", "unknown")).toThrow("Unknown fictional demo");
  });
});
