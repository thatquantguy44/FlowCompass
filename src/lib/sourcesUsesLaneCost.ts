/** Explicitly versioned lane costs and independent v2 result reconciliation. */
import Ajv from "ajv";
import schema from "../../contracts/sources_uses/solve-request-v2.schema.json";
import { canonicalHash, configurationHash, solveRequestHash, type ConfigurationContent, type SolveRequest } from "./sourcesUsesContract";
import { verifySolveResponse, type SolveResponse } from "./sourcesUsesSolver";

export interface LaneCost { source_id: string; use_id: string; cost_bps: number; provenance: "user_input" | "sim" }
export interface LaneSolveRequest extends Omit<SolveRequest, "api_schema_version"> {
  api_schema_version: "2.0.0";
  lane_costs: LaneCost[];
}
export interface LaneSolveResponse extends Omit<SolveResponse, "api_schema_version" | "model_version" | "totals"> {
  api_schema_version: "2.0.0";
  model_version: "sxu-continuous-lp/2";
  totals: (NonNullable<SolveResponse["totals"]> & {lane_cost_annual: number}) | null;
}
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const invalid = (): never => { throw new Error("The lane-cost response does not reconcile with this funding book."); };
const validateSchema = new Ajv({strict: false}).compile(schema);

export async function laneConfigurationHash(content: ConfigurationContent, costs: LaneCost[]): Promise<string> {
  return canonicalHash({
    configuration: {
      ...content,
      sources: [...content.sources].sort((a,b) => compare(a.id,b.id)),
      uses: [...content.uses].sort((a,b) => compare(a.id,b.id)),
      compatibility: [...content.compatibility].sort((a,b) => compare(a.source_id,b.source_id) || compare(a.use_id,b.use_id)),
    },
    lane_costs: [...costs].sort((a,b) => compare(a.source_id,b.source_id) || compare(a.use_id,b.use_id)),
  });
}
export async function laneRequestHash(request: LaneSolveRequest): Promise<string> {
  return canonicalHash({api_schema_version:request.api_schema_version, currency:request.currency, configuration_hash:request.configuration_hash});
}
export async function assertLaneRequest(request: LaneSolveRequest): Promise<void> {
  if (!validateSchema(request)) throw new Error("Invalid lane-cost request.");
  const c = request.configuration;
  if (new Set(c.sources.map(s => s.id)).size !== c.sources.length || new Set(c.uses.map(u => u.id)).size !== c.uses.length ||
      [...c.sources,...c.uses].some(r => r.currency !== request.currency)) throw new Error("Invalid lane-cost book.");
  const pairs = new Set<string>();
  const rules = new Map<string, typeof c.compatibility[number]>();
  const key = (a: string, b: string) => JSON.stringify([a,b]);
  for (const rule of c.compatibility) {
    const k=key(rule.source_id,rule.use_id);
    if (rules.has(k) || !c.sources.some(s=>s.id===rule.source_id) || !c.uses.some(u=>u.id===rule.use_id)) throw new Error("Invalid lane rule.");
    rules.set(k,rule);
  }
  for (const lane of request.lane_costs) {
    const k=key(lane.source_id,lane.use_id);
    if (pairs.has(k) || rules.get(k)?.status !== "allowed") throw new Error("Lane cost requires a unique, eligible pair.");
    pairs.add(k);
  }
  if (await laneConfigurationHash(c, request.lane_costs) !== request.configuration_hash) throw new Error("Lane-cost configuration hash does not match.");
}

/** Check v2 identity and lane economics, then independently validate the common v1 business constraints. */
export async function verifyLaneSolveResponse(request: LaneSolveRequest, input: unknown): Promise<LaneSolveResponse> {
  try {
    await assertLaneRequest(request);
    if (!input || typeof input !== "object" || Array.isArray(input)) return invalid();
    const result=input as LaneSolveResponse;
    const c=request.configuration;
    const modes=new Set([...c.sources,...c.uses,...c.compatibility,...request.lane_costs].map(r=>r.provenance));
    const mode=modes.size===1 ? modes.has("sim") ? "SIM" : "USER_INPUT" : "MIXED";
    if (result.api_schema_version!=="2.0.0" || result.model_version!=="sxu-continuous-lp/2" ||
        result.configuration_hash!==request.configuration_hash || result.request_hash!==await laneRequestHash(request) || result.source_mode!==mode) return invalid();
    let totals: SolveResponse["totals"] = null;
    if (result.totals !== null) {
      const expectedKeys=["nominal","coverage","demand","shortfall","funding_cost_annual","lane_cost_annual","shortfall_penalty_annual","objective_annual","internalization_rate","unclassified_coverage"];
      if (!result.totals || typeof result.totals!=="object" || Object.keys(result.totals).length!==expectedKeys.length || expectedKeys.some(k=>!Object.hasOwn(result.totals!,k)) || !Array.isArray(result.flows)) return invalid();
      const laneCost=result.flows.reduce((sum, flow) => {
        const lane=request.lane_costs.find(row=>row.source_id===flow.source_id && row.use_id===flow.use_id);
        return sum + flow.nominal * (lane?.cost_bps ?? 0) / 10000;
      },0);
      const funding=result.flows.reduce((sum,flow)=>sum+flow.nominal*(c.sources.find(row=>row.id===flow.source_id)?.cost_bps??NaN)/10000,0);
      const penalty=c.uses.filter(row=>row.policy==="soft").reduce((sum,use)=>{
        const coverage=result.flows.filter(flow=>flow.use_id===use.id).reduce((n,flow)=>n+flow.nominal*(1-(c.sources.find(source=>source.id===flow.source_id)?.haircut_pct??NaN)/100),0);
        return sum+Math.max(0,use.amount-coverage)*use.shortfall_penalty_bps/10000;
      },0);
      const strict=(a:number,b:number)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-9*Math.max(Math.abs(a),Math.abs(b));
      if (!strict(result.totals.lane_cost_annual,laneCost) || !strict(result.totals.funding_cost_annual,funding) || !strict(result.totals.shortfall_penalty_annual,penalty) || !strict(result.totals.objective_annual,funding+laneCost+penalty)) return invalid();
      const {lane_cost_annual: _lane, ...base} = result.totals;
      totals={...base, objective_annual:base.objective_annual-laneCost};
    }
    const v1: SolveRequest={api_schema_version:"1.0.0",currency:request.currency,configuration:c,configuration_hash:await configurationHash(c)};
    const baseModes=new Set([...c.sources,...c.uses,...c.compatibility].map(r=>r.provenance));
    const baseMode=baseModes.size===1 ? baseModes.has("sim") ? "SIM" : "USER_INPUT" : "MIXED";
    const shadow={...result,api_schema_version:"1.0.0",model_version:"sxu-continuous-lp/1",configuration_hash:v1.configuration_hash,request_hash:await solveRequestHash(v1),source_mode:baseMode,totals};
    await verifySolveResponse(v1,shadow);
    return result;
  } catch { return invalid(); }
}
