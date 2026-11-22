import { decimal, decimalString, subtractDecimal } from "./sourcesUsesDecimal";
import { timestampMicros } from "./sourcesUsesDates";

/** A replay already checked by the workspace's independent solver verifier. */
export interface ComparableReplay {
  decision_at: string;
  known_at: string;
  snapshot_hash: string;
  selection_hash: string;
  solve: {
    request: { api_schema_version: string; currency: string; configuration: { uses: { id: string; policy: string; priority_tier: number; shortfall_penalty_bps: number }[] } };
    result: {
      api_schema_version: string; model_version: string; currency: string; status: string; verified: boolean;
      totals: { coverage: number; demand: number; shortfall: number; objective_annual: number } | null;
      flows: { source_id: string; use_id: string; nominal: number; coverage: number }[];
    };
  };
}

const change = (before: number, after: number) => decimalString(subtractDecimal(decimal(after), decimal(before)));
const unavailable = (reason: string) => ({ status: "UNAVAILABLE" as const, reason });
const byId = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const objective = (replay: ComparableReplay) => JSON.stringify([...replay.solve.request.configuration.uses]
  .map(use => [use.id, use.policy, use.priority_tier, use.shortfall_penalty_bps])
  .sort((a, b) => byId(String(a[0]), String(b[0]))));
const supportedModel = (replay: ComparableReplay) => {
  const { request, result } = replay.solve;
  return request.api_schema_version === result.api_schema_version &&
    (request.api_schema_version === "1.0.0" && result.model_version === "sxu-continuous-lp/1" ||
      request.api_schema_version === "2.0.0" && result.model_version === "sxu-continuous-lp/2");
};

/** Compare modeled outcomes for one decision time; no historical P&L is inferred. */
export function comparePointInTimeReplays(baseline: ComparableReplay, restated: ComparableReplay) {
  let decision: bigint, firstKnown: bigint, secondDecision: bigint, secondKnown: bigint;
  try {
    decision = timestampMicros(baseline.decision_at);
    firstKnown = timestampMicros(baseline.known_at);
    secondDecision = timestampMicros(restated.decision_at);
    secondKnown = timestampMicros(restated.known_at);
  } catch { return unavailable("A replay clock is invalid."); }
  if (firstKnown !== decision) return unavailable("The baseline must be as-known at decision time.");
  if (secondDecision !== decision) return unavailable("The decision times differ.");
  if (secondKnown <= decision) return unavailable("The restatement needs a later knowledge cutoff.");
  const first = baseline.solve.result, second = restated.solve.result;
  if (!first.verified || first.status !== "optimal" || !first.totals || !second.verified || second.status !== "optimal" || !second.totals) return unavailable("Both replays need verified optimal allocations.");
  if (first.currency !== baseline.solve.request.currency || second.currency !== restated.solve.request.currency || first.currency !== second.currency) return unavailable("The currencies differ; no FX conversion is applied.");
  if (!supportedModel(baseline) || !supportedModel(restated) || first.model_version !== second.model_version || first.api_schema_version !== second.api_schema_version) return unavailable("The model versions or result contracts differ.");
  if (objective(baseline) !== objective(restated)) return unavailable("The use priority, policy or penalty objective rules differ.");

  const metrics = (key: "coverage" | "demand" | "shortfall" | "objective_annual") => ({
    baseline: first.totals![key], restated: second.totals![key], change: change(first.totals![key], second.totals![key]),
  });
  const flows = new Map<string, { source_id: string; use_id: string; baseline_nominal: number; baseline_coverage: number; restated_nominal: number; restated_coverage: number }>();
  for (const flow of first.flows) flows.set(JSON.stringify([flow.source_id, flow.use_id]), { source_id: flow.source_id, use_id: flow.use_id, baseline_nominal: flow.nominal, baseline_coverage: flow.coverage, restated_nominal: 0, restated_coverage: 0 });
  for (const flow of second.flows) {
    const key = JSON.stringify([flow.source_id, flow.use_id]);
    const row = flows.get(key) ?? { source_id: flow.source_id, use_id: flow.use_id, baseline_nominal: 0, baseline_coverage: 0, restated_nominal: 0, restated_coverage: 0 };
    row.restated_nominal = flow.nominal; row.restated_coverage = flow.coverage; flows.set(key, row);
  }
  const rows = [...flows.values()].sort((a, b) => byId(a.source_id, b.source_id) || byId(a.use_id, b.use_id))
    .map(row => ({ ...row, change_nominal: change(row.baseline_nominal, row.restated_nominal), change_coverage: change(row.baseline_coverage, row.restated_coverage) }));
  return {
    status: "COMPARABLE" as const, schema_version: "sxu-pit-comparison/1" as const,
    decision_at: baseline.decision_at, baseline_known_at: baseline.known_at, restated_known_at: restated.known_at,
    baseline_snapshot_hash: baseline.snapshot_hash, restated_snapshot_hash: restated.snapshot_hash,
    baseline_selection_hash: baseline.selection_hash, restated_selection_hash: restated.selection_hash,
    model_version: first.model_version, currency: first.currency,
    amount_unit: "native_currency" as const, objective_horizon: "annual" as const,
    totals: { coverage: metrics("coverage"), demand: metrics("demand"), shortfall: metrics("shortfall"), objective_annual: metrics("objective_annual") },
    flows: rows,
  };
}
