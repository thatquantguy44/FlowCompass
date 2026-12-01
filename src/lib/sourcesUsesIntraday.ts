import { canonicalHash, configurationHash, type SolveRequest } from "./sourcesUsesContract";
import { timestampMicros } from "./sourcesUsesDates";
import { verifySolveResponse } from "./sourcesUsesSolver";
import { verifyLaneSolveResponse, type LaneSolveRequest } from "./sourcesUsesLaneCost";
import { verifiedPlanHash } from "./sourcesUsesPlanHash";

export interface TimingEvidence {
  origin: string | null;
  captured_at: string | null;
  expires_at: string | null;
  provenance: "user_input" | "warehouse" | "provider" | "sim";
  reconciliation: "RECONCILED" | "UNRECONCILED" | "CONFLICT" | "MISSING";
}
export interface IntradayInput {
  schema_version: "sxu-intraday/1" | "sxu-intraday/2";
  configuration_hash: string;
  request_hash: string;
  as_of: string;
  sources: { source_id: string; instruction_at: string | null; available_at: string | null; cutoff_at: string | null; time_to_cash_minutes: number | null; calendar: "OPEN" | "CLOSED" | "UNKNOWN"; evidence: TimingEvidence }[];
  uses: { use_id: string; deadline_at: string | null; evidence: TimingEvidence }[];
}
export interface DeadlineCoverage {
  use_id: string; legal_entity: string; currency: string; deadline_at: string; demand: number;
  timely: number; late: number; blocked: number; unallocated: number; deadline_gap: number; missed: boolean;
}
interface TimelineEvent { at: string; incoming: number; demand: number; balance: number; uncovered: number }
interface TimelineGroup { legal_entity: string; currency: string; events: TimelineEvent[]; maximum_deficit: number; timely_coverage: boolean }

function shape(value: unknown, keys: readonly string[]): void {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid timing record.");
  const actual = Object.keys(value);
  if (actual.length !== keys.length || keys.some(key => !Object.hasOwn(value, key))) throw new Error("Unexpected or missing timing field.");
}
function nullableTimestamp(value: unknown): bigint | null {
  if (value === null) return null;
  if (typeof value !== "string") throw new Error("Invalid timing timestamp.");
  return timestampMicros(value);
}
function evidenceIssues(evidence: TimingEvidence, asOf: bigint, label: string): string[] {
  shape(evidence, ["origin", "captured_at", "expires_at", "provenance", "reconciliation"]);
  if (evidence.origin !== null && (typeof evidence.origin !== "string" || evidence.origin.length > 256)) throw new Error("Invalid evidence origin.");
  if (!["user_input", "warehouse", "provider", "sim"].includes(evidence.provenance) || !["RECONCILED", "UNRECONCILED", "CONFLICT", "MISSING"].includes(evidence.reconciliation)) throw new Error("Invalid evidence classification.");
  const captured = nullableTimestamp(evidence.captured_at), expires = nullableTimestamp(evidence.expires_at);
  if (captured !== null && expires !== null && expires < captured) return [`${label}: conflicting evidence dates`];
  const issues = [];
  if (!evidence.origin?.trim() || captured === null) issues.push(`${label}: evidence missing`);
  if (captured !== null && captured > asOf) issues.push(`${label}: evidence captured after as-of`);
  if (expires === null) issues.push(`${label}: evidence expiry unknown`);
  if (expires !== null && expires <= asOf) issues.push(`${label}: evidence expired`);
  if (evidence.reconciliation !== "RECONCILED") issues.push(`${label}: evidence ${evidence.reconciliation.toLowerCase()}`);
  return issues;
}
function isoMicros(value: bigint): string {
  const milliseconds = value >= 0n ? value / 1000n : (value - 999n) / 1000n;
  const microseconds = value - milliseconds * 1000n;
  return new Date(Number(milliseconds)).toISOString().replace("Z", `${microseconds.toString().padStart(3, "0")}Z`);
}

/** Reconcile an explicit schedule to a verified SXU allocation; no cash is invented. */
export async function evaluateIntraday(request: SolveRequest | LaneSolveRequest, inputResult: unknown, value: IntradayInput) {
  const result = request.api_schema_version === "2.0.0" ? await verifyLaneSolveResponse(request, inputResult) : await verifySolveResponse(request, inputResult);
  if (!result.verified || result.status !== "optimal") throw new Error("A verified allocation is required for timing analysis.");
  if (!request.configuration.uses.some(use => use.amount > 0)) throw new Error("At least one positive obligation is required for timing analysis.");
  if (request.api_schema_version === "1.0.0" && await configurationHash(request.configuration) !== request.configuration_hash) throw new Error("Configuration hash mismatch.");
  shape(value, ["schema_version", "configuration_hash", "request_hash", "as_of", "sources", "uses"]);
  if (value.schema_version !== (request.api_schema_version === "2.0.0" ? "sxu-intraday/2" : "sxu-intraday/1") || value.configuration_hash !== request.configuration_hash || value.request_hash !== result.request_hash || !Array.isArray(value.sources) || !Array.isArray(value.uses)) throw new Error("Timing snapshot does not match this solve.");
  const asOf = nullableTimestamp(value.as_of);
  if (asOf === null) throw new Error("An explicit as-of is required.");
  const sourceIds = new Set(request.configuration.sources.map(s => s.id)), useIds = new Set(request.configuration.uses.map(u => u.id));
  if (value.sources.length !== sourceIds.size || value.uses.length !== useIds.size || new Set(value.sources.map(s => s.source_id)).size !== sourceIds.size || new Set(value.uses.map(u => u.use_id)).size !== useIds.size || value.sources.some(s => !sourceIds.has(s.source_id)) || value.uses.some(u => !useIds.has(u.use_id))) throw new Error("Timing records must match all source and use IDs exactly once.");
  const issues: string[] = [], blocked: string[] = [], availability = new Map<string, bigint>();
  const usedIds = new Set(result.flows.filter(f => f.coverage > 0).map(f => f.source_id));
  for (const s of value.sources) {
    shape(s, ["source_id", "instruction_at", "available_at", "cutoff_at", "time_to_cash_minutes", "calendar", "evidence"]);
    if (!["OPEN", "CLOSED", "UNKNOWN"].includes(s.calendar) || (s.time_to_cash_minutes !== null && (!Number.isInteger(s.time_to_cash_minutes) || s.time_to_cash_minutes < 0 || s.time_to_cash_minutes > 10080))) throw new Error("Invalid time-to-cash or calendar state.");
    const instruction = nullableTimestamp(s.instruction_at), available = nullableTimestamp(s.available_at), cutoff = nullableTimestamp(s.cutoff_at);
    const evidence = evidenceIssues(s.evidence, asOf, `Source ${s.source_id}`);
    if (instruction !== null && available !== null && s.time_to_cash_minutes !== null && available < instruction + BigInt(s.time_to_cash_minutes) * 60_000_000n) throw new Error("Availability contradicts declared time-to-cash.");
    if (!usedIds.has(s.source_id)) continue;
    issues.push(...evidence);
    if (instruction === null || available === null || cutoff === null || s.time_to_cash_minutes === null || s.calendar === "UNKNOWN") { issues.push(`Source ${s.source_id}: timing incomplete`); continue; }
    if (s.calendar === "CLOSED" || instruction > cutoff) { blocked.push(s.source_id); continue; }
    availability.set(s.source_id, available < asOf ? asOf : available);
  }
  const deadlines = new Map<string, bigint>();
  for (const u of value.uses) {
    shape(u, ["use_id", "deadline_at", "evidence"]);
    const deadline = nullableTimestamp(u.deadline_at), evidence = evidenceIssues(u.evidence, asOf, `Use ${u.use_id}`);
    const use = request.configuration.uses.find(item => item.id === u.use_id)!;
    if (deadline !== null && deadline < asOf) throw new Error("Use deadline precedes the analysis as-of.");
    if (use.amount === 0) continue;
    issues.push(...evidence);
    if (deadline === null) issues.push(`Use ${u.use_id}: deadline missing`);
    else deadlines.set(u.use_id, deadline);
  }
  const planHash = await verifiedPlanHash(result);
  const timingHash = await canonicalHash({ plan_hash: planHash, snapshot: { ...value, sources: [...value.sources].sort((a,b) => a.source_id < b.source_id ? -1 : a.source_id > b.source_id ? 1 : 0), uses: [...value.uses].sort((a,b) => a.use_id < b.use_id ? -1 : a.use_id > b.use_id ? 1 : 0) } });
  const containsSim = result.source_mode !== "USER_INPUT" || [...value.sources, ...value.uses].some(row => row.evidence.provenance === "sim");
  if (issues.length) return { timing_hash: timingHash, plan_hash: planHash, status: "INCOMPLETE" as const, timely_coverage: null, origin_authenticated: false, contains_sim: containsSim, issues, blocked_sources: blocked.sort(), groups: [] as TimelineGroup[], deadlines: [] as DeadlineCoverage[] };
  const deadlineCoverage: DeadlineCoverage[] = request.configuration.uses.filter(use => use.amount > 0).map(use => {
    const deadline = deadlines.get(use.id)!;
    let timely = 0, late = 0, blockedAmount = 0, allocated = 0;
    for (const flow of result.flows.filter(flow => flow.use_id === use.id)) {
      allocated += flow.coverage;
      const at = availability.get(flow.source_id);
      if (at === undefined) blockedAmount += flow.coverage;
      else if (at <= deadline) timely += flow.coverage;
      else late += flow.coverage;
    }
    const deadlineGap = Math.max(0, use.amount - timely);
    return { use_id: use.id, legal_entity: use.legal_entity, currency: request.currency, deadline_at: isoMicros(deadline), demand: use.amount,
      timely, late, blocked: blockedAmount, unallocated: Math.max(0, use.amount - allocated), deadline_gap: deadlineGap,
      missed: deadlineGap > 1e-9 * Math.max(use.amount, 1e-9) };
  }).sort((a, b) => a.use_id < b.use_id ? -1 : a.use_id > b.use_id ? 1 : 0);
  const events = new Map<string, Map<bigint, Map<string, { incoming: number; demand: number }>>>();
  function event(entity: string, time: bigint, useId: string) {
    if (!events.has(entity)) events.set(entity, new Map());
    const entityEvents = events.get(entity)!;
    if (!entityEvents.has(time)) entityEvents.set(time, new Map());
    const uses = entityEvents.get(time)!;
    if (!uses.has(useId)) uses.set(useId, { incoming: 0, demand: 0 });
    return uses.get(useId)!;
  }
  for (const use of request.configuration.uses) if (use.amount > 0) event(use.legal_entity, deadlines.get(use.id)!, use.id).demand += use.amount;
  for (const flow of result.flows) {
    const at = availability.get(flow.source_id);
    if (at !== undefined) event(request.configuration.uses.find(u => u.id === flow.use_id)!.legal_entity, at, flow.use_id).incoming += flow.coverage;
  }
  const groups = [...events.entries()].sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0).map(([legal_entity, entries]) => {
    let balance = 0, maximum_deficit = 0, timelyCoverage = true;
    const useAmounts = new Map(request.configuration.uses.map(use => [use.id, use.amount]));
    const useBalances = new Map<string, number>();
    const rows = [...entries.entries()].sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0).map(([at, uses]) => {
      let incoming = 0, demand = 0;
      for (const [id, amounts] of uses) {
        incoming += amounts.incoming; demand += amounts.demand;
        useBalances.set(id, (useBalances.get(id) ?? 0) + amounts.incoming - amounts.demand);
      }
      balance += incoming - demand;
      const uncovered = [...useBalances.values()].reduce((sum, amount) => sum + Math.max(0, -amount), 0);
      maximum_deficit = Math.max(maximum_deficit, uncovered);
      if ([...useBalances].some(([id, amount]) => -amount > 1e-9 * Math.max(useAmounts.get(id)!, 1e-9))) timelyCoverage = false;
      return { at: isoMicros(at), incoming, demand, balance, uncovered };
    });
    return { legal_entity, currency: request.currency, events: rows, maximum_deficit, timely_coverage: timelyCoverage };
  });
  return { timing_hash: timingHash, plan_hash: planHash, status: "COMPLETE" as const, timely_coverage: groups.every(g => g.timely_coverage), origin_authenticated: false, contains_sim: containsSim, issues, blocked_sources: blocked.sort(), groups, deadlines: deadlineCoverage };
}
