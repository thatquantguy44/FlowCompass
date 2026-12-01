import { adaptFundingLedger } from "@/lib/sourcesUsesFundingAdapter";
import { parseUniqueJson } from "@/data/sourcesUses";
import { verifySignedFundingExport, SignedExportError, type FundingTrustPolicy } from "@/lib/server/signedFundingExport";
import { timestampMicros } from "@/lib/sourcesUsesDates";
import { json } from "@/lib/server/http";
export const runtime="nodejs";
const fail=(status:number,code:string)=>json({code},{status,headers:{"cache-control":"no-store"}});
export async function POST(request:Request) {
  // No production trust registry/source has been selected. This endpoint cannot grant real origin trust.
  if(process.env.NODE_ENV==="production"||process.env.VERCEL_ENV==="production")return fail(503,"SOURCE_PRODUCTION_UNCONFIGURED");
  if(request.headers.has("origin")&&request.headers.get("origin")!==new URL(request.url).origin)return fail(403,"CROSS_ORIGIN_DENIED");
  const registry=process.env.SXU_FUNDING_TRUST_REGISTRY;if(!registry)return fail(503,"SOURCE_TRUST_NOT_CONFIGURED");
  let policy:FundingTrustPolicy;try{policy=JSON.parse(registry);}catch{return fail(503,"SOURCE_TRUST_NOT_CONFIGURED");}
  try{
    const bytes=await request.arrayBuffer();if(bytes.byteLength>524288)return fail(413,"REQUEST_TOO_LARGE");
    const now=new Date().toISOString();
    const checked=verifySignedFundingExport(parseUniqueJson(new TextDecoder("utf-8",{fatal:true}).decode(bytes)),policy,now);
    const adapted=await adaptFundingLedger(JSON.stringify(checked.payload));
    if(adapted.status==="READY"){const payload=checked.payload as {as_of:string;expires_at:string};const at=timestampMicros(now),asOf=timestampMicros(payload.as_of);if(asOf>at||at-asOf>BigInt(policy.max_age_seconds)*1_000_000n||timestampMicros(payload.expires_at)<=at)return fail(422,"SOURCE_FUNDING_STALE");}
    if(adapted.status!=="READY")return fail(422,"SOURCE_FUNDING_CONTRACT_REJECTED");
    return json({receipt:checked.receipt,adapter:adapted},{headers:{"cache-control":"no-store"}});
  }catch(error){return fail(422,error instanceof SignedExportError?error.code:"SOURCE_ENVELOPE_INVALID");}
}
