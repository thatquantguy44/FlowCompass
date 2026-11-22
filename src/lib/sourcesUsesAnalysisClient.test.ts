import { describe, expect, it } from "vitest";
import { baseProblem, toSyntheticAnalysisConfiguration } from "@/data/sourcesUsesSynthetic";
import { workspaceRequest } from "./sourcesUsesClient";
import { assertAnalysisContext, evidenceStatus } from "./sourcesUsesAnalysis";
import { syntheticEvidenceTemplate } from "./sourcesUsesAnalysisClient";
import { timestampMicros } from "./sourcesUsesDates";

describe("fictional evidence example", () => {
  it("binds to the SIM book and marks every invented observation as SIM", async () => {
    const request = await workspaceRequest(toSyntheticAnalysisConfiguration(baseProblem(), "Fictional"), true);
    const context = syntheticEvidenceTemplate(request, "2026-11-13T16:00:00.000Z");
    assertAnalysisContext(request, context);
    expect(context.sources.map(s => s.maturity_date).slice(0, 4)).toEqual(["2026-11-14", "2026-11-20", "2026-12-13", "2026-11-14"]);
    const evidence = [...context.sources.flatMap(s => [s.capacity, s.rate]), ...context.uses.map(u => u.obligation), ...context.compatibility.map(c => c.evidence)];
    expect(evidence.every(e => e?.provenance === "sim" && e.origin?.includes("Fictional") && evidenceStatus(e, timestampMicros(context.as_of)) === "SIM")).toBe(true);
    expect(context.baseline).toBeNull();
  });
  it("cannot fabricate evidence for a user-input book", async () => {
    const request = await workspaceRequest(toSyntheticAnalysisConfiguration(baseProblem(), "Fictional"), true);
    request.configuration.sources[0].provenance = "user_input";
    expect(() => syntheticEvidenceTemplate(request, "2026-11-13T16:00:00.000Z")).toThrow();
  });
});
