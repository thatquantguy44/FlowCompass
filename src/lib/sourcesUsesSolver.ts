import { solveRequestHash, type SolveRequest } from "./sourcesUsesContract";
import { compatibilityDecision } from "./sourcesUsesCompatibility";

export interface FundingFlow { source_id: string; use_id: string; nominal: number; coverage: number }
export interface SolveResponse {
  api_schema_version: "1.0.0"; model_version: "sxu-continuous-lp/1";
  request_hash: string; configuration_hash: string; currency: string;
  source_mode: "SIM" | "USER_INPUT" | "MIXED";
  status: "optimal" | "infeasible" | "unverified" | "error" | "limit" | "unbounded";
  verified: boolean; flows: FundingFlow[];
  sources: { source_id: string; used: number; idle: number; capacity: number; shadow_price: number | null }[];
  uses: { use_id: string; coverage: number; shortfall: number; demand: number; marginal_cost: number | null }[];
  totals: { nominal: number; coverage: number; demand: number; shortfall: number; funding_cost_annual: number; shortfall_penalty_annual: number; objective_annual: number; internalization_rate: number | null; unclassified_coverage: number } | null;
  stages: { tier: number; weighted_shortfall: number }[];
  diagnostic: { minimum_hard_gap: number; uses: { use_id: string; gap: number }[] } | null;
  verification: { business_passed: boolean; lp_primal_passed: boolean; lp_dual_passed: boolean };
  solver: { backend: string; formulation: "LP"; dual_semantics: string; runtime_seconds: number; version?: string };
}
const invalid = (): never => { throw new Error("The solver response does not reconcile with this funding book."); };
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const close = (a: number, b: number) => finite(a) && finite(b) && Math.abs(a - b) <= Math.max(1e-8, 1e-9 * Math.max(Math.abs(a), Math.abs(b)));

const exact = (value: unknown, required: string[], optional: string[] = []): boolean => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const keys = Object.keys(value);
  return required.every(key => Object.hasOwn(value, key)) && keys.every(key => required.includes(key) || optional.includes(key));
};

/** Recompute business checks independently of the Python model's LP matrices. */
export async function verifySolveResponse(request: SolveRequest, input: unknown): Promise<SolveResponse> {
  try {
    const result = input as SolveResponse, c = request.configuration;
    if (!exact(input, ["api_schema_version", "model_version", "request_hash", "configuration_hash", "currency", "source_mode", "status", "verified", "flows", "sources", "uses", "totals", "stages", "diagnostic", "verification", "solver"]) ||
      !exact(result.solver, ["backend", "formulation", "dual_semantics", "runtime_seconds"], ["version"]) ||
      result.solver.backend !== "scipy-highs" || result.solver.dual_semantics !== "FINAL_COST_STAGE_CONDITIONAL_ON_FIXED_TIERS" ||
      (result.solver.version !== undefined && (typeof result.solver.version !== "string" || !/^[0-9][0-9A-Za-z.+_-]{0,63}$/.test(result.solver.version))) ||
      typeof result.verified !== "boolean" || !exact(result.verification, ["business_passed", "lp_primal_passed", "lp_dual_passed"]) ||
      Object.values(result.verification).some(value => typeof value !== "boolean") ||
      !Array.isArray(result.flows) || result.flows.some(row => !exact(row, ["source_id", "use_id", "nominal", "coverage"])) ||
      !Array.isArray(result.sources) || result.sources.some(row => !exact(row, ["source_id", "used", "idle", "capacity", "shadow_price"])) ||
      !Array.isArray(result.uses) || result.uses.some(row => !exact(row, ["use_id", "coverage", "shortfall", "demand", "marginal_cost"])) ||
      !Array.isArray(result.stages) || result.stages.some(row => !exact(row, ["tier", "weighted_shortfall"]) || !Number.isInteger(row.tier) || !finite(row.weighted_shortfall) || row.weighted_shortfall < 0) ||
      (result.totals !== null && !exact(result.totals, ["nominal", "coverage", "demand", "shortfall", "funding_cost_annual", "shortfall_penalty_annual", "objective_annual", "internalization_rate", "unclassified_coverage"])) ||
      (result.diagnostic !== null && (!exact(result.diagnostic, ["minimum_hard_gap", "uses"]) || !Array.isArray(result.diagnostic.uses) || result.diagnostic.uses.some(row => !exact(row, ["use_id", "gap"]))))) return invalid();
    const records = [...c.sources, ...c.uses, ...c.compatibility];
    const modes = new Set(records.map((r) => r.provenance));
    const mode = modes.size === 1 ? modes.has("sim") ? "SIM" : "USER_INPUT" : "MIXED";
    if (!result || result.api_schema_version !== "1.0.0" || result.model_version !== "sxu-continuous-lp/1" || result.configuration_hash !== request.configuration_hash || result.request_hash !== await solveRequestHash(request) || result.currency !== request.currency || result.source_mode !== mode || result.solver.formulation !== "LP" || !finite(result.solver.runtime_seconds) || result.solver.runtime_seconds < 0 || !Array.isArray(result.flows) || !Array.isArray(result.sources) || !Array.isArray(result.uses) || !Array.isArray(result.stages)) return invalid();
    if (result.status !== "optimal") {
      if (!["infeasible", "unverified", "error", "limit", "unbounded"].includes(result.status) || result.verified !== false || result.flows.length || result.sources.length || result.uses.length || result.totals !== null) return invalid();
      if (result.diagnostic) {
        const rows = result.diagnostic.uses;
        if (result.status !== "infeasible" || !Array.isArray(rows) || new Set(rows.map((r) => r.use_id)).size !== rows.length || rows.some((row) => !finite(row.gap) || row.gap < 0 || !c.uses.some((u) => u.id === row.use_id && u.policy === "hard" && row.gap <= u.amount + 1e-6)) || !close(rows.reduce((n, r) => n + r.gap, 0), result.diagnostic.minimum_hard_gap)) return invalid();
      }
      return result;
    }
    if (result.verified !== true || result.diagnostic !== null || result.verification.business_passed !== true || result.verification.lp_primal_passed !== true || result.verification.lp_dual_passed !== true || !result.totals) return invalid();
    const sources = new Map(c.sources.map((s) => [s.id, s])), uses = new Map(c.uses.map((u) => [u.id, u]));
    const used = new Map(c.sources.map((s) => [s.id, 0])), covered = new Map(c.uses.map((u) => [u.id, 0]));
    const seen = new Set<string>(); let funding = 0, internal = 0, unclassified = 0;
    for (const flow of result.flows) {
      const source = sources.get(flow.source_id), use = uses.get(flow.use_id), key = JSON.stringify([flow.source_id, flow.use_id]);
      if (!source || !use || seen.has(key) || !finite(flow.nominal) || flow.nominal < 0 || !close(flow.coverage, flow.nominal * (1 - source.haircut_pct / 100))) return invalid();
      seen.add(key);
      const rule = c.compatibility.find((r) => r.source_id === source.id && r.use_id === use.id);
      if (!compatibilityDecision({ source_currency: source.currency, use_currency: use.currency, source_entity: source.legal_entity, use_entity: use.legal_entity, status: rule?.status }).allowed || [source.maximum, use.maximum].some((upper) => upper !== null && flow.nominal > upper + 1e-9 * Math.max(Math.abs(upper), 1e-9))) return invalid();
      used.set(source.id, used.get(source.id)! + flow.nominal); covered.set(use.id, covered.get(use.id)! + flow.coverage);
      funding += flow.nominal * source.cost_bps / 10000;
      if (source.internality === "internal") internal += flow.coverage;
      if (source.internality === "unclassified") unclassified += flow.coverage;
    }
    const tolerance = (bound: number) => 1e-9 * Math.max(Math.abs(bound), 1e-9);
    if (result.sources.length !== sources.size || result.uses.length !== uses.size || new Set(result.sources.map((s) => s.source_id)).size !== sources.size || new Set(result.uses.map((u) => u.use_id)).size !== uses.size) return invalid();
    for (const row of result.sources) {
      const s = sources.get(row.source_id);
      if (!s || used.get(s.id)! > s.amount + tolerance(s.amount) || !close(row.used, used.get(s.id)!) || !close(row.idle, s.amount - row.used) || !close(row.capacity, s.amount) || (row.shadow_price !== null && !finite(row.shadow_price))) return invalid();
    }
    let gap = 0, penalty = 0;
    for (const row of result.uses) {
      const u = uses.get(row.use_id);
      if (!u) return invalid();
      const coverage = covered.get(u.id)!, shortfall = Math.max(0, u.amount - coverage);
      if (coverage > u.amount + tolerance(u.amount) || (u.policy === "hard" && (shortfall > tolerance(u.amount) || (u.amount > 0 && coverage === 0))) || !close(row.coverage, coverage) || !close(row.shortfall, shortfall) || !close(row.demand, u.amount) || (row.marginal_cost !== null && !finite(row.marginal_cost))) return invalid();
      gap += shortfall; if (u.policy === "soft") penalty += shortfall * u.shortfall_penalty_bps / 10000;
    }
    const nominal = [...used.values()].reduce((a,b) => a+b,0), coverage = [...covered.values()].reduce((a,b) => a+b,0);
    const expected = { nominal, coverage, demand: c.uses.reduce((a,u) => a+u.amount,0), shortfall:gap, funding_cost_annual:funding, shortfall_penalty_annual:penalty, objective_annual:funding+penalty, unclassified_coverage:unclassified };
    if (Object.entries(expected).some(([key,value]) => !close(result.totals![key as keyof typeof expected], value))) return invalid();
    const internality = coverage > 0 && unclassified === 0 ? internal / coverage : null;
    if (internality === null ? result.totals.internalization_rate !== null : !close(result.totals.internalization_rate!, internality)) return invalid();
    const tiers = [...new Set(c.uses.filter((u) => u.policy === "soft").map((u) => u.priority_tier))].sort((a,b) => a-b);
    if (result.stages.length !== tiers.length || result.stages.some((row,i) => {
      if (row.tier !== tiers[i]) return true;
      const members=c.uses.filter((u)=>u.policy === "soft" && u.priority_tier === row.tier);
      const factor=Math.max(0,...members.map((u)=>u.shortfall_penalty_bps))||1;
      const actual=members.reduce((sum,u)=>{const gap=Math.max(0,u.amount-covered.get(u.id)!);return sum+(gap<=tolerance(u.amount)?0:gap)*(u.shortfall_penalty_bps/factor);},0);
      return !close(row.weighted_shortfall/factor,actual);
    })) return invalid();
    return result;
  } catch { return invalid(); }
}
