import { canonicalHash } from "@/lib/sourcesUsesContract";
import { buildReview, type ReviewArtifact, type ReviewDisposition } from "@/lib/sourcesUsesReview";

export interface AuthenticatedReviewDraft {disposition:ReviewDisposition;reason:string}
/** Called only after PostgreSQL authentication and a fresh service solve. */
export async function buildAuthenticatedReview(artifact:ReviewArtifact,freshResult:unknown,draft:AuthenticatedReviewDraft,reviewerId:string,at:Date,previousHash:string|null) {
  if(!draft||typeof draft!=="object"||Array.isArray(draft)||Object.keys(draft).sort().join(",")!=="disposition,reason")throw new Error("Invalid review input.");
  if(typeof reviewerId!=="string"||!(/^[A-Za-z_][A-Za-z0-9_.@-]{0,62}$/).test(reviewerId))throw new Error("Authenticated PostgreSQL reviewer required.");
  const declared={reviewer:reviewerId,disposition:draft.disposition,reason:draft.reason};
  const [submitted,fresh]=await Promise.all([buildReview(artifact,declared,at,previousHash),buildReview({request:artifact.request,result:freshResult},declared,at,previousHash)]);
  if(submitted.analysis_hash!==fresh.analysis_hash||submitted.proposed_plan_hash!==fresh.proposed_plan_hash||submitted.baseline_hash!==fresh.baseline_hash)throw new Error("The reviewed allocation changed; run the analysis again.");
  const core={schema_version:"sxu-postgres-review/1" as const,analysis_hash:fresh.analysis_hash,configuration_hash:fresh.configuration_hash,request_hash:fresh.request_hash,proposed_plan_hash:fresh.proposed_plan_hash,baseline_hash:fresh.baseline_hash,model_version:fresh.model_version,currency:fresh.currency,as_of:fresh.as_of,horizon_days:fresh.horizon_days,source_mode:fresh.source_mode,evidence_summary:fresh.evidence_summary,reviewer_id:reviewerId,authentication:"POSTGRES_SCRAM" as const,recorded_at:at.toISOString(),disposition:fresh.disposition,reason:fresh.reason,previous_hash:previousHash};
  return {...core,record_hash:await canonicalHash(core)};
}
export type AuthenticatedReview=Awaited<ReturnType<typeof buildAuthenticatedReview>>;
