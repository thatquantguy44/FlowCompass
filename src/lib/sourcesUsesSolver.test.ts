import { describe, expect, it } from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/solver-vectors.json";
import type { SolveRequest } from "./sourcesUsesContract";
import { verifySolveResponse } from "./sourcesUsesSolver";

describe("SXU Python/TypeScript solver-output equivalence", () => {
  it.each(vectors)("reconciles $name against the exact request", async ({ request, result }) => {
    expect(await verifySolveResponse(request as SolveRequest, result)).toEqual(result);
  });
  it.each(["request", "cost", "flow", "provenance", "coverage", "verification"])("rejects tampered %s", async (field) => {
    const { request, result } = structuredClone(vectors[0]);
    if (field === "request") result.request_hash = "0".repeat(64);
    if (field === "cost") result.totals!.objective_annual += 1;
    if (field === "flow") result.flows[0].nominal += 1;
    if (field === "provenance") result.source_mode = "LIVE";
    if (field === "coverage") result.flows[0].coverage += 1;
    if (field === "verification") result.verification.business_passed = false;
    await expect(verifySolveResponse(request as SolveRequest, result)).rejects.toThrow();
  });
  it("rejects an infeasible response containing a partial allocation", async () => {
    const { request, result } = structuredClone(vectors[2]); result.flows = vectors[0].result.flows;
    await expect(verifySolveResponse(request as SolveRequest, result)).rejects.toThrow();
  });
});

it.each(["root","solver","flow","totals","boolean"])("rejects undeclared or mistyped solver output: %s",async(scope)=>{
  const {request,result}=structuredClone(vectors[0]);
  const input=scope==="root"?{...result,extra_field:"must-not-be-forwarded"}:scope==="solver"?{...result,solver:{...result.solver,extra_field:"must-not-be-forwarded"}}:scope==="flow"?{...result,flows:[{...result.flows[0],extra_field:"must-not-be-forwarded"}]}:scope==="totals"?{...result,totals:{...result.totals,extra_field:"must-not-be-forwarded"}}:{...result,verified:"true"};
  await expect(verifySolveResponse(request as SolveRequest,input)).rejects.toThrow();
});
