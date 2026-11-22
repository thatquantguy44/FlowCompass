import { afterEach,beforeEach,expect,it,vi } from "vitest";
import vectors from "../../../../../contracts/sources_uses/fixtures/resilience-vectors.json";
import { POST } from "./route";
beforeEach(()=>{vi.stubEnv("SOURCES_USES_API_TOKEN","test-token");vi.stubEnv("NODE_ENV","test");});afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
const request=()=>new Request("http://localhost/api/sources-uses/resilience",{method:"POST",body:JSON.stringify(vectors[0].request)});
it("reconciles the exact source-maturity scenario at the terminal boundary",async()=>{
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response(JSON.stringify(vectors[0].result))));
  const response=await POST(request());expect(response.status).toBe(200);expect((await response.json()).resilience.resilience_hash).toBe(vectors[0].result.resilience.resilience_hash);
});
it("rejects a modified scenario allocation without returning the base plan",async()=>{
  const result=structuredClone(vectors[0].result);result.resilience.scenario!.result.flows[0].nominal+=100;
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response(JSON.stringify(result))));
  const response=await POST(request());expect(response.status).toBe(502);expect(await response.text()).not.toContain('"base"');
});
