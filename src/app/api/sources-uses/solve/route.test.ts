import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import vectors from "../../../../../contracts/sources_uses/fixtures/solver-vectors.json";
import { POST } from "./route";

beforeEach(() => { vi.stubEnv("SOURCES_USES_API_TOKEN", "test-secret"); vi.stubEnv("NODE_ENV", "test"); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const request = () => new Request("http://localhost/api/sources-uses/solve", { method:"POST", body:JSON.stringify(vectors[0].request) });
describe("SXU terminal service boundary", () => {
  it("fails closed without service credentials", async () => {
    vi.stubEnv("SOURCES_USES_API_TOKEN", ""); const fetch = vi.fn(); vi.stubGlobal("fetch",fetch);
    expect((await POST(request())).status).toBe(503); expect(fetch).not.toHaveBeenCalled();
  });
  it("checks the exact request and response, forwarding only server credentials", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(vectors[0].result))); vi.stubGlobal("fetch",fetch);
    const r = await POST(request()); expect(r.status).toBe(200); expect(await r.json()).toEqual(vectors[0].result);
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe("Bearer test-secret");
  });
  it("rejects an upstream response with altered cost", async () => {
    const result=structuredClone(vectors[0].result); result.totals!.objective_annual += 5;
    vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response(JSON.stringify(result))));
    expect((await POST(request())).status).toBe(502);
  });
  it("reports unavailable service without a substitute result", async () => {
    vi.stubGlobal("fetch",vi.fn().mockRejectedValue(new Error("sensitive connection string")));
    const r=await POST(request());expect(r.status).toBe(503);expect(await r.text()).not.toContain("sensitive");
  });
  it("blocks cross-origin requests and invalid configuration hashes", async () => {
    const fetch=vi.fn();vi.stubGlobal("fetch",fetch);
    const cross=new Request(request(),{headers:{Origin:"https://unexpected.example"}});
    expect((await POST(cross)).status).toBe(403);
    const bad=structuredClone(vectors[0].request);bad.configuration_hash="0".repeat(64);
    expect((await POST(new Request("http://localhost/api/sources-uses/solve",{method:"POST",body:JSON.stringify(bad)}))).status).toBe(422);
    expect(fetch).not.toHaveBeenCalled();
  });
});

it("does not forward undeclared upstream fields to the browser",async()=>{
  const result={...vectors[0].result,extra_field:{private_value:"must-not-be-forwarded"}};
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response(JSON.stringify(result))));
  const response=await POST(request());expect(response.status).toBe(502);expect(await response.text()).not.toContain("must-not-be-forwarded");
});
