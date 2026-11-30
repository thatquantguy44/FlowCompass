import { describe, expect, it } from "vitest";
import { workspaceTemplates } from "./WorkspaceTemplates";

describe("funding-only workspace guide templates", () => {
  const newGuideNames = [
    "Payment-day triage",
    "Liquidity contingency",
    "Repo/refinancing maturity cliff",
    "Counterparty outage",
    "Cost of resilience",
    "Intraday settlement timing",
    "Legal-entity ring fence",
    "Fund redemption / capital-call coverage",
    "Acquisition / close-day bridge",
    "Data-quality fire drill",
    "Historical replay and audit",
    "Why did the allocation change?",
    "Multi-currency liquidity visibility",
  ];

  it("lists every approved funding-only guide with explicit source, use, and follow-up prompts", () => {
    expect(workspaceTemplates.map((template) => template.name)).toEqual([
      "Daily funding allocation",
      "Repo refinancing",
      "Margin-call coverage",
      "Funding-cost review",
      ...newGuideNames,
    ]);
    for (const name of newGuideNames) {
      const template = workspaceTemplates.find((entry) => entry.name === name);
      expect(template?.purpose).toBeTruthy();
      expect(template?.sources).toBeTruthy();
      expect(template?.uses).toBeTruthy();
      expect(template?.followUp).toBeTruthy();
    }
  });

  it("keeps multi-currency visibility outside FX and cross-currency optimization", () => {
    const template = workspaceTemplates.find((entry) => entry.name === "Multi-currency liquidity visibility");
    expect(template?.sources).toContain("one configuration per currency");
    expect(template?.followUp).toContain("FX conversion, netting, hedging and cross-currency optimization");
  });
});
