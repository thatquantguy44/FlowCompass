import { afterEach,beforeEach,expect,it,vi } from "vitest";
import vectors from "../../../../../contracts/sources_uses/fixtures/analysis-vectors.json";
import { POST } from "./route";
beforeEach(()=>{vi.stubEnv("SOURCES_USES_API_TOKEN","test-token");vi.stubEnv("NODE_ENV","test");});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
const request=()=>new Request("http://localhost/api/sources-uses/analyze",{method:"POST",body:JSON.stringify(vectors[0].request)});
it("checks real Python evidence/baseline vectors at the terminal boundary",async()=>{
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response(JSON.stringify(vectors[0].result))));
  const response=await POST(request());expect(response.status).toBe(200);expect((await response.json()).analysis.analysis_hash).toBe(vectors[0].result.analysis.analysis_hash);
});
it.each(["origin","savings","hash"])("rejects a tampered analysis %s",async(field)=>{
  const result=structuredClone(vectors[0].result);
  if(field==="origin")result.analysis.origin_authenticated=true;
  if(field==="savings")result.analysis.comparison.net_savings_horizon=999;
  if(field==="hash")result.analysis.analysis_hash="0".repeat(64);
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response(JSON.stringify(result))));
  expect((await POST(request())).status).toBe(502);
});
