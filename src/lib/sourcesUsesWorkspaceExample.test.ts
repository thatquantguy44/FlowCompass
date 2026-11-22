import { describe, expect, it } from "vitest";
import { validateConfiguration } from "@/data/sourcesUses";
import { createWorkspaceExample, isWorkspaceExample, workspaceExampleEvidence } from "./sourcesUsesWorkspaceExample";
import { workspaceRequest } from "./sourcesUsesClient";
import { assertAnalysisContext } from "./sourcesUsesAnalysis";

describe("fictional workspace example", () => {
  it("creates an explicitly SIM book and a matched fictional baseline", async () => {
    const book = createWorkspaceExample();
    expect(validateConfiguration(book)).toEqual([]);
    expect(book.name).toContain("SIM");
    expect([...book.sources, ...book.uses, ...book.compatibility].every(row => row.provenance === "sim")).toBe(true);
    await expect(workspaceRequest(book, false)).rejects.toThrow(/SIM/);
    const request = await workspaceRequest(book, true);
    const context = workspaceExampleEvidence(request, "2026-11-13T16:00:00.000Z");
    assertAnalysisContext(request, context);
    expect(context.baseline).toEqual({configuration_hash:request.configuration_hash,as_of:context.as_of,currency:"USD",flows:[{source_id:"S2",use_id:"U1",nominal:90}],movement_cost_bps:1});
    expect([...context.sources.flatMap(row => [row.capacity,row.rate]),...context.uses.map(row => row.obligation),...context.compatibility.map(row => row.evidence)].every(e => e?.provenance === "sim")).toBe(true);
  });
  it("never supplies invented baseline or evidence to an altered or user-input book", async () => {
    const book=createWorkspaceExample();
    expect(isWorkspaceExample(book)).toBe(true);
    book.sources[0].amount=99;
    expect(isWorkspaceExample(book)).toBe(false);
    const request=await workspaceRequest(book,true);
    expect(() => workspaceExampleEvidence(request, "2026-11-13T16:00:00.000Z")).toThrow();
    book.sources[0].provenance="user_input";
    const mixed=await workspaceRequest(book,true);
    expect(() => workspaceExampleEvidence(mixed, "2026-11-13T16:00:00.000Z")).toThrow();
  });
});
