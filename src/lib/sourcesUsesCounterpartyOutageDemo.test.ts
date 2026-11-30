import { describe, expect, it } from "vitest";
import { createDemoConfiguration } from "./sourcesUsesDemoPacks";
import {
  COUNTERPARTY_OUTAGE_DEMO_VERSION,
  createCounterpartyOutageContext,
  identifyCounterpartyOutageContext,
  matchingCounterpartyOutageVariant,
} from "./sourcesUsesCounterpartyOutageDemo";

describe("fictional counterparty-outage companion analytics", () => {
  it("binds declared counterparty and maturity evidence to an unchanged base or outage book", async () => {
    const base = createDemoConfiguration("counterparty-outage", "base");
    const stress = createDemoConfiguration("counterparty-outage", "stress");
    expect(COUNTERPARTY_OUTAGE_DEMO_VERSION).toBe("sxu-counterparty-outage-demo/1");
    expect(await matchingCounterpartyOutageVariant(base)).toBe("base");
    expect(await matchingCounterpartyOutageVariant(stress)).toBe("stress");

    const complete = await createCounterpartyOutageContext(base, "complete");
    expect(complete.sources.find(row => row.source_id === "COUNTERPARTY_LINE")?.maturity_date).toBe("2026-11-28");
    expect(complete.sources.find(row => row.source_id === "COUNTERPARTY_LINE")?.counterparty).toBe("Fictional dealer North");
    expect(await identifyCounterpartyOutageContext(base, JSON.stringify(complete))).toBe("complete");

    const missing = await createCounterpartyOutageContext(base, "missing");
    expect(missing.sources.find(row => row.source_id === "COUNTERPARTY_LINE")?.maturity_date).toBeNull();
    expect(await identifyCounterpartyOutageContext(base, JSON.stringify(missing))).toBe("missing");

    const edited = structuredClone(base);
    edited.sources[0].amount += 1;
    expect(await matchingCounterpartyOutageVariant(edited)).toBeNull();
    await expect(createCounterpartyOutageContext(edited, "complete")).rejects.toThrow(/unchanged SIM/i);
  });
});
