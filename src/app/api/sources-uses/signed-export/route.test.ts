import { afterEach, expect, it, vi } from "vitest";
import { POST } from "./route";
afterEach(()=>vi.unstubAllEnvs());
it("AC-SOURCE fails closed when a real source/trust registry has not been configured",async()=>{vi.stubEnv("NODE_ENV","test");vi.stubEnv("SXU_FUNDING_TRUST_REGISTRY","");const response=await POST(new Request("http://localhost/api/sources-uses/signed-export",{method:"POST",body:"{}"}));expect(response.status).toBe(503);expect(await response.json()).toEqual({code:"SOURCE_TRUST_NOT_CONFIGURED"});});
it("does not enable production trust through an uploaded envelope",async()=>{vi.stubEnv("NODE_ENV","production");const response=await POST(new Request("http://localhost/api/sources-uses/signed-export",{method:"POST",body:'{"trusted":true}'}));expect(response.status).toBe(503);});

it("AC-SOURCE verifies a signed fictional payload through the read-only route using only in-memory test keys",async()=>{
  const {generateKeyPairSync,sign,createHash}=await import("node:crypto");
  const {canonicalJson}=await import("@/lib/sourcesUsesContract");
  const {fundingExample}=await import("@/lib/sourcesUsesFundingAdapterExample");
  const {publicKey,privateKey}=generateKeyPairSync("ed25519");
  const payload=Buffer.from(JSON.stringify(fundingExample("valid")));
  const message={schema_version:"sxu-signed-funding-export/1",key_id:"route-test-key",source_id:"fictional-ledger",audience:"conformance",retrieval_id:"route-retrieval",issued_at:"2026-11-27T09:00:00Z",expires_at:"2026-11-27T09:10:00Z",payload_base64:payload.toString("base64"),payload_sha256:createHash("sha256").update(payload).digest("hex")};
  const envelope={...message,signature_base64:sign(null,Buffer.from(canonicalJson(message)),privateKey).toString("base64")};
  const policy={schema_version:"sxu-funding-trust/1",purpose:"conformance-only",audience:"conformance",expected_retrieval_id:"route-retrieval",max_age_seconds:600,keys:[{key_id:"route-test-key",source_id:"fictional-ledger",public_key_pem:publicKey.export({type:"spki",format:"pem"}).toString(),not_before:"2026-11-27T00:00:00Z",expires_at:"2026-11-28T00:00:00Z",revoked:false}]};
  vi.stubEnv("NODE_ENV","test");vi.stubEnv("SXU_FUNDING_TRUST_REGISTRY",JSON.stringify(policy));
  vi.useFakeTimers();vi.setSystemTime(new Date("2026-11-27T09:05:00Z"));
  try{const response=await POST(new Request("http://localhost/api/sources-uses/signed-export",{method:"POST",body:JSON.stringify(envelope)}));expect(response.status).toBe(200);const output=await response.json();expect(output.receipt).toMatchObject({signature_verified:true,origin_authenticated:false});expect(output.adapter.status).toBe("READY");const freshMessage={...message,issued_at:"2026-12-01T09:00:00Z",expires_at:"2026-12-01T09:10:00Z"};policy.keys[0].expires_at="2026-12-02T00:00:00Z";vi.stubEnv("SXU_FUNDING_TRUST_REGISTRY",JSON.stringify(policy));vi.setSystemTime(new Date("2026-12-01T09:05:00Z"));const staleEnvelope={...freshMessage,signature_base64:sign(null,Buffer.from(canonicalJson(freshMessage)),privateKey).toString("base64")};const stale=await POST(new Request("http://localhost/api/sources-uses/signed-export",{method:"POST",body:JSON.stringify(staleEnvelope)}));expect(stale.status).toBe(422);expect((await stale.json()).code).toBe("SOURCE_FUNDING_STALE");}finally{vi.useRealTimers();}
});
