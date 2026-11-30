import { describe, expect, it } from "vitest";
import { workspaceRequest } from "./sourcesUsesClient";
import { assertReverseStressInput } from "./sourcesUsesReverseStress";
import { createDemoConfiguration } from "./sourcesUsesDemoPacks";
import {
  createLiquidityContingencyContext,
  createLiquidityContingencyReverseStress,
  identifyLiquidityContingencyContext,
  LIQUIDITY_CONTINGENCY_DEMO_VERSION,
  matchingLiquidityContingencyVariant,
} from "./sourcesUsesLiquidityContingencyDemo";

describe("fictional liquidity-contingency companion analytics", () => {
  it("binds declared maturity evidence to an unchanged base or stress book", async () => {
    const base = createDemoConfiguration("liquidity-contingency", "base");
    const stress = createDemoConfiguration("liquidity-contingency", "stress");
    expect(LIQUIDITY_CONTINGENCY_DEMO_VERSION).toBe("sxu-liquidity-contingency-demo/1");
    expect(await matchingLiquidityContingencyVariant(base)).toBe("base");
    expect(await matchingLiquidityContingencyVariant(stress)).toBe("stress");

    const complete = await createLiquidityContingencyContext(base, "complete");
    expect(complete.sources.find(row => row.source_id === "SUPPLIER_LINE")?.maturity_date).toBe("2026-11-28");
    expect(complete.sources.find(row => row.source_id === "SUPPLIER_LINE")?.counterparty).toBe("Fictional supplier-line lender");
    expect(await identifyLiquidityContingencyContext(base, JSON.stringify(complete))).toBe("complete");

    const missing = await createLiquidityContingencyContext(base, "missing");
    expect(missing.sources.find(row => row.source_id === "SUPPLIER_LINE")?.maturity_date).toBeNull();
    expect(await identifyLiquidityContingencyContext(base, JSON.stringify(missing))).toBe("missing");

    const edited = structuredClone(base);
    edited.sources[0].amount += 1;
    expect(await matchingLiquidityContingencyVariant(edited)).toBeNull();
    await expect(createLiquidityContingencyContext(edited, "complete")).rejects.toThrow(/unchanged SIM/i);
  });

  it("creates a reproducible declared reverse-stress grid only for the base book", async () => {
    const base = createDemoConfiguration("liquidity-contingency", "base");
    const input = await createLiquidityContingencyReverseStress(base);
    const request = await workspaceRequest(base, true);
    expect(input.levels).toEqual([0, 0.5, 1]);
    expect(input.source_shocks).toEqual([
      { source_id: "OPERATING_CASH", capacity_loss_pct: 100, haircut_add_pct: 0 },
      { source_id: "BACKUP_FACILITY", capacity_loss_pct: 100, haircut_add_pct: 0 },
    ]);
    expect(input.timing).toBeNull();
    expect(input.recovery).toBeNull();
    assertReverseStressInput(request, input);
    await expect(createLiquidityContingencyReverseStress(createDemoConfiguration("liquidity-contingency", "stress"))).rejects.toThrow(/base book/i);
  });
});
