import { afterEach, expect, it, vi } from "vitest";
import { POST } from "./route";
import { decisionExample } from "@/lib/sourcesUsesDecisionExamples";
import vectors from "../../../../../contracts/decision_lab/vectors.json";
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
it("AC-API verifies the decision worker result before returning it",async()=>{
  vi.stubEnv("SOURCES_USES_API_TOKEN","test-token");vi.stubEnv("NODE_ENV","test");
  const request=await decisionExample("timing"),vector=vectors.find(v=>v.id==="timing")!;
  vi.stubGlobal("fetch",vi.fn(async()=>new Response(JSON.stringify(vector.result),{status:200})));
  const response=await POST(new Request("http://localhost/api/sources-uses/decision-lab",{method:"POST",body:JSON.stringify(request)}));
  expect(response.status).toBe(200);expect((await response.json()).timed.result.verified).toBe(true);
  const changed=structuredClone(vector.result);changed.request_hash="0".repeat(64);
  vi.stubGlobal("fetch",vi.fn(async()=>new Response(JSON.stringify(changed),{status:200})));
  const rejected=await POST(new Request("http://localhost/api/sources-uses/decision-lab",{method:"POST",body:JSON.stringify(request)}));
  expect(rejected.status).toBe(502);
});
it("retains production and origin guards",async()=>{
  vi.stubEnv("NODE_ENV","production");vi.stubEnv("SXU_PRODUCTION_ENABLED","");
  expect((await POST(new Request("http://localhost/api/sources-uses/decision-lab",{method:"POST",body:"{}"}))).status).toBe(503);
});
