import { generateKeyPairSync, sign, createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { canonicalJson } from "@/lib/sourcesUsesContract";
import { fundingExample } from "@/lib/sourcesUsesFundingAdapterExample";
import { verifySignedFundingExport, type FundingTrustPolicy, type SignedFundingExport } from "./signedFundingExport";

function fixture() {
  const {publicKey,privateKey}=generateKeyPairSync("ed25519");
  const payload=Buffer.from(JSON.stringify(fundingExample("valid")));
  const message={schema_version:"sxu-signed-funding-export/1" as const,key_id:"test-key",source_id:"fictional-ledger",audience:"flowcompass-conformance",retrieval_id:"test-export-001",issued_at:"2026-11-27T09:00:00Z",expires_at:"2026-11-27T09:10:00Z",payload_base64:payload.toString("base64"),payload_sha256:createHash("sha256").update(payload).digest("hex")};
  const envelope:SignedFundingExport={...message,signature_base64:sign(null,Buffer.from(canonicalJson(message)),privateKey).toString("base64")};
  const policy:FundingTrustPolicy={schema_version:"sxu-funding-trust/1",purpose:"conformance-only",audience:"flowcompass-conformance",expected_retrieval_id:"test-export-001",max_age_seconds:600,keys:[{key_id:"test-key",source_id:"fictional-ledger",public_key_pem:publicKey.export({type:"spki",format:"pem"}).toString(),not_before:"2026-11-27T00:00:00Z",expires_at:"2026-11-28T00:00:00Z",revoked:false}]};
  return {envelope,policy};
}
describe("AC-SOURCE read-only signed funding boundary",()=>{
  it("verifies an ephemeral test key without granting real origin authentication",()=>{const {envelope,policy}=fixture();const result=verifySignedFundingExport(envelope,policy,"2026-11-27T09:05:00Z");expect(result.payload).toEqual(fundingExample("valid"));expect(result.receipt).toMatchObject({signature_verified:true,source_binding_verified:true,origin_authenticated:false,trust_scope:"conformance-only"});});
  it.each(["payload","signature","audience","source","key","retrieval","revoked","expired","future","key-expiry","unknown-field","unconfigured","duplicate-key"])("rejects %s",kind=>{
    const {envelope:e,policy:p}=fixture();let now="2026-11-27T09:05:00Z";
    if(kind==="payload")e.payload_base64=Buffer.from("{}").toString("base64");
    if(kind==="signature")e.signature_base64=Buffer.alloc(64).toString("base64");
    if(kind==="audience")e.audience="other";if(kind==="source")e.source_id="other";if(kind==="key")e.key_id="other";if(kind==="retrieval")e.retrieval_id="old-export";
    if(kind==="revoked")p.keys[0].revoked=true;if(kind==="expired")now="2026-11-27T09:10:00Z";if(kind==="future")now="2026-11-27T08:59:59Z";if(kind==="key-expiry")p.keys[0].expires_at="2026-11-27T09:04:00Z";
    if(kind==="unknown-field")Object.assign(e,{trusted:true});if(kind==="unconfigured")p.expected_retrieval_id="";if(kind==="duplicate-key")p.keys.push(p.keys[0]);
    expect(()=>verifySignedFundingExport(e,p,now)).toThrow();
  });
});
