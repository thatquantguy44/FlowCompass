import type {laneResilienceReport} from "./sourcesUsesLaneResilience";
import type {LaneSolveResponse} from "./sourcesUsesLaneCost";
import type { resilienceReport } from "./sourcesUsesResilience";
import type { FundingFlow, SolveResponse } from "./sourcesUsesSolver";

type Report = Awaited<ReturnType<typeof resilienceReport>>|Awaited<ReturnType<typeof laneResilienceReport>>;
const compare = (a:string,b:string) => a<b?-1:a>b?1:0;
const key = (source:string,use:string) => JSON.stringify([source,use]);

/** Present two already-verified plans. Capacity removed is not a funding flow. */
export function compareResilienceAllocations(base:SolveResponse|LaneSolveResponse,report:Report) {
  const scenario=report.scenario?.result;
  if(!scenario)return {sources:[],flows:[],uses:[]};
  const baseValid=base.verified&&base.status==="optimal",scenarioValid=scenario.verified&&scenario.status==="optimal";
  const originalSources=new Map(baseValid?base.sources.map(row=>[row.source_id,row]):[]);
  const stressedSources=new Map(scenarioValid?scenario.sources.map(row=>[row.source_id,row]):[]);
  const sources=[...report.sources].sort((a,b)=>compare(a.source_id,b.source_id)).map(row=>{
    const before=originalSources.get(row.source_id)?.used??null,after=stressedSources.get(row.source_id)?.used??null;
    return {source_id:row.source_id,original_capacity:row.capacity,scenario_capacity:row.capacity_after_scenario,unavailable_capacity:row.capacity-row.capacity_after_scenario,base_draw:before,scenario_draw:after,draw_change:before!==null&&after!==null?after-before:null};
  });
  if(!baseValid||!scenarioValid)return {sources,flows:[],uses:[]};
  const originalFlows=new Map(base.flows.map(row=>[key(row.source_id,row.use_id),row]));
  const stressedFlows=new Map(scenario.flows.map(row=>[key(row.source_id,row.use_id),row]));
  const pairs=new Map<string,FundingFlow>();
  for(const row of [...base.flows,...scenario.flows])pairs.set(key(row.source_id,row.use_id),row);
  const flows=[...pairs.entries()].map(([id,row])=>{
    const before=originalFlows.get(id),after=stressedFlows.get(id);
    return {source_id:row.source_id,use_id:row.use_id,base_nominal:before?.nominal??0,scenario_nominal:after?.nominal??0,nominal_change:(after?.nominal??0)-(before?.nominal??0),base_coverage:before?.coverage??0,scenario_coverage:after?.coverage??0};
  }).sort((a,b)=>compare(a.source_id,b.source_id)||compare(a.use_id,b.use_id));
  const scenarioUses=new Map(scenario.uses.map(row=>[row.use_id,row]));
  const uses=[...base.uses].sort((a,b)=>compare(a.use_id,b.use_id)).map(row=>{
    const after=scenarioUses.get(row.use_id)!;
    return {use_id:row.use_id,demand:row.demand,base_coverage:row.coverage,scenario_coverage:after.coverage,base_shortfall:row.shortfall,scenario_shortfall:after.shortfall};
  });
  return {sources,flows,uses};
}
