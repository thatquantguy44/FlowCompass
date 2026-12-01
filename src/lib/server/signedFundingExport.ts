/** Server-only, read-only conformance boundary. Real trust anchors remain unconfigured. */
import { createHash, createPublicKey, verify } from "node:crypto";
import { parseUniqueJson } from "@/data/sourcesUses";
import { canonicalJson } from "@/lib/sourcesUsesContract";
import { timestampMicros } from "@/lib/sourcesUsesDates";

export interface SignedFundingExport {schema_version:"sxu-signed-funding-export/1";key_id:string;source_id:string;audience:string;retrieval_id:string;issued_at:string;expires_at:string;payload_base64:string;payload_sha256:string;signature_base64:string}
export interface FundingTrustPolicy {schema_version:"sxu-funding-trust/1";purpose:"conformance-only";audience:string;expected_retrieval_id:string;max_age_seconds:number;keys:{key_id:string;source_id:string;public_key_pem:string;not_before:string;expires_at:string;revoked:boolean}[]}
export class SignedExportError extends Error {constructor(public code:string){super(code);}}
function reject(code:string):never {throw new SignedExportError(code); }
const hash=(value:string|Buffer)=>createHash("sha256").update(value).digest("hex");
const fields=["schema_version","key_id","source_id","audience","retrieval_id","issued_at","expires_at","payload_base64","payload_sha256","signature_base64"].sort().join(",");
function stamp(value:string){try{return timestampMicros(value);}catch{return reject("SOURCE_CLOCK_INVALID");}}
function base64(value:string,max:number){if(typeof value!=="string"||value.length>max*2)reject("SOURCE_ENCODING_INVALID");const bytes=Buffer.from(value,"base64");if(bytes.length>max||bytes.toString("base64")!==value)reject("SOURCE_ENCODING_INVALID");return bytes;}

/** The public-key registry is supplied by the server, never by an uploaded envelope. */
export function verifySignedFundingExport(raw:unknown,policy:FundingTrustPolicy,now:string) {
  if(policy?.schema_version!=="sxu-funding-trust/1"||policy.purpose!=="conformance-only"||!policy.audience||!policy.expected_retrieval_id||!Number.isInteger(policy.max_age_seconds)||policy.max_age_seconds<1||policy.max_age_seconds>86400||!Array.isArray(policy.keys)||new Set(policy.keys.map(k=>k.key_id)).size!==policy.keys.length)reject("SOURCE_TRUST_NOT_CONFIGURED");
  if(!raw||typeof raw!=="object"||Array.isArray(raw)||Object.keys(raw).sort().join(",")!==fields)reject("SOURCE_ENVELOPE_INVALID");
  const e=raw as SignedFundingExport;
  if(e.schema_version!=="sxu-signed-funding-export/1"||Object.values(e).some(v=>typeof v!=="string")||![e.key_id,e.source_id,e.audience,e.retrieval_id].every(v=>/^[A-Za-z0-9_.:-]{1,128}$/.test(v))||!/^[a-f0-9]{64}$/.test(e.payload_sha256))reject("SOURCE_ENVELOPE_INVALID");
  const key=policy.keys.find(k=>k.key_id===e.key_id);
  if(!key||key.revoked!==false||key.source_id!==e.source_id||e.audience!==policy.audience||e.retrieval_id!==policy.expected_retrieval_id)reject("SOURCE_BINDING_REJECTED");
  const at=stamp(now),issued=stamp(e.issued_at),expires=stamp(e.expires_at),keyStart=stamp(key.not_before),keyEnd=stamp(key.expires_at),age=BigInt(policy.max_age_seconds)*1_000_000n;
  if(issued<keyStart||issued>at||expires<=at||keyEnd<=at||expires>keyEnd||at-issued>age||expires-issued>age)reject("SOURCE_FRESHNESS_REJECTED");
  const bytes=base64(e.payload_base64,393216),signature=base64(e.signature_base64,64);
  if(signature.length!==64||hash(bytes)!==e.payload_sha256)reject("SOURCE_DIGEST_REJECTED");
  const {signature_base64:_,...message}=e;
  try{if(!key.public_key_pem.startsWith("-----BEGIN PUBLIC KEY-----")||key.public_key_pem.length>4096)reject("SOURCE_TRUST_NOT_CONFIGURED");const publicKey=createPublicKey(key.public_key_pem);if(publicKey.asymmetricKeyType!=="ed25519"||!verify(null,Buffer.from(canonicalJson(message)),publicKey,signature))reject("SOURCE_SIGNATURE_REJECTED");}catch(error){if(error instanceof SignedExportError)throw error;reject("SOURCE_SIGNATURE_REJECTED");}
  let payload:unknown;
  try{const decoded=new TextDecoder("utf-8",{fatal:true}).decode(bytes);payload=parseUniqueJson(decoded);}catch{reject("SOURCE_PAYLOAD_INVALID");}
  return {payload,receipt:{schema_version:"sxu-signed-export-receipt/1",signature_verified:true,source_binding_verified:true,origin_authenticated:false,trust_scope:"conformance-only",source_id:e.source_id,key_id:e.key_id,retrieval_id:e.retrieval_id,audience:e.audience,issued_at:e.issued_at,checked_at:now,expires_at:e.expires_at,payload_sha256:e.payload_sha256,envelope_hash:hash(canonicalJson(e))}};
}
