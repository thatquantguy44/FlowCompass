import type { LaneSolveResponse } from "./sourcesUsesLaneCost";
import type { SolveResponse } from "./sourcesUsesSolver";

/** Presentation only; the caller supplies the independently verified service result. */
export function presentationFromVerifiedSolve(result: SolveResponse | LaneSolveResponse) {
  if (result.status !== "optimal" || !result.verified || !result.totals) throw new Error("A verified optimal allocation is required.");
  const percent=(part:number,total:number)=>total>0?100*part/total:null;
  return {
    flows:result.flows,
    sources:result.sources.map(row=>({...row,percent:percent(row.used,row.capacity)})),
    uses:result.uses.map(row=>({...row,percent:percent(row.coverage,row.demand)})),
    cost:{funding:result.totals.funding_cost_annual,lane:"lane_cost_annual" in result.totals ? result.totals.lane_cost_annual : 0,shortfall:result.totals.shortfall_penalty_annual,objective:result.totals.objective_annual},
  };
}
