import { canonicalHash } from "./sourcesUsesContract";
import type { LaneSolveResponse } from "./sourcesUsesLaneCost";
import type { SolveResponse } from "./sourcesUsesSolver";

/** Identity of the actual allocation, including which equal-cost lanes were selected. */
export async function verifiedPlanHash(result: SolveResponse | LaneSolveResponse): Promise<string> {
  const flows = [...result.flows].sort((a, b) => a.source_id < b.source_id ? -1 : a.source_id > b.source_id ? 1 : a.use_id < b.use_id ? -1 : a.use_id > b.use_id ? 1 : 0);
  return canonicalHash({ model_version: result.model_version, request_hash: result.request_hash, flows });
}
