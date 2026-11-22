import { useEffect, useRef, useState } from "react";
import { Panel } from "@/components/ui/Panel";
import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { solveLaneWorkspace } from "@/lib/sourcesUsesLaneClient";
import { solveWorkspace } from "@/lib/sourcesUsesClient";
import { applyWorkspaceStress } from "@/lib/sourcesUsesStress";

type Solve=Awaited<ReturnType<typeof solveWorkspace>>|Awaited<ReturnType<typeof solveLaneWorkspace>>;
type Comparison={configuration:SourcesUsesConfiguration;allowSim:boolean;base:Solve;scenario:Solve;inputs:{sourceId:string;capacityPercent:number;haircutShift:number;costShiftBps:number;demandPercent:number}};
const fmt=(value:number)=>value.toLocaleString(undefined,{maximumFractionDigits:6});
export function WorkspaceStress({configuration,allowSim}:{configuration:SourcesUsesConfiguration;allowSim:boolean}) {
  const [source,setSource]=useState(configuration.sources[0]?.id??""),[capacity,setCapacity]=useState("100"),[haircut,setHaircut]=useState("0"),[cost,setCost]=useState("0"),[demand,setDemand]=useState("100");
  const [saved,setSaved]=useState<Comparison|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const active=useRef<AbortController|null>(null),revision=useRef(0),latest=useRef({configuration,allowSim});latest.current={configuration,allowSim};
  function reset(){revision.current++;active.current?.abort();active.current=null;setSaved(null);setBusy(false);setError("");}
  useEffect(()=>{reset();setSource(configuration.sources[0]?.id??"");return()=>{revision.current++;active.current?.abort();};},[configuration,allowSim]);
  async function run(){
    reset();const id=revision.current,controller=new AbortController();active.current=controller;setBusy(true);
    try {
      if([capacity,haircut,cost,demand].some(value=>!value.trim()))throw new Error("Enter all stress values.");
      const inputs={sourceId:source,capacityPercent:Number(capacity),haircutShift:Number(haircut),costShiftBps:Number(cost),demandPercent:Number(demand)};
      const variant=applyWorkspaceStress(configuration,inputs);
      const solve=configuration.schemaVersion===2?solveLaneWorkspace:solveWorkspace;
      const base=await solve(configuration,controller.signal,allowSim);
      if(controller.signal.aborted)return;
      const scenario=await solve(variant,controller.signal,allowSim);
      if(!controller.signal.aborted&&id===revision.current&&latest.current.configuration===configuration&&latest.current.allowSim===allowSim)setSaved({configuration,allowSim,base,scenario,inputs});
    }catch(cause){if(!controller.signal.aborted&&id===revision.current)setError(cause instanceof Error?cause.message:"Stress analysis failed.");}
    finally{if(active.current===controller){active.current=null;setBusy(false);}}
  }
  const current=saved?.configuration===configuration&&saved.allowSim===allowSim?saved:null;
  const base=current?.base.result,scenario=current?.scenario.result;
  const comparable=base?.status==="optimal"&&base.verified&&base.totals&&scenario?.status==="optimal"&&scenario.verified&&scenario.totals;
  return <section aria-label="Workspace stress comparison"><Panel title="Workspace stress comparison" code="STRESS" resizable={false}><div className="space-y-3 p-3 text-xs text-term-text-dim">
    <p>Change one source's capacity, haircut and cost, and scale all use demands. The original book is unchanged. Both books are freshly solved; this is a declared what-if, not a forecast.</p>
    <div className="flex flex-wrap gap-3"><label>Stress source <select aria-label="Stress source" value={source} onChange={e=>{reset();setSource(e.target.value);}} className="border border-term-border bg-term-panel p-1">{configuration.sources.map(row=><option key={row.id} value={row.id}>{row.label} ({row.id})</option>)}</select></label>
      {([["Source capacity (%)",capacity,setCapacity],["Haircut change (percentage points)",haircut,setHaircut],["Funding cost change (bps)",cost,setCost],["Use demand scale (%)",demand,setDemand]] as const).map(([label,value,set])=><label key={label}>{label} <input aria-label={label} type="number" value={value} onChange={e=>{reset();set(e.target.value);}} className="w-24 border border-term-border bg-term-panel p-1" /></label>)}
      <button type="button" className="term-btn disabled:opacity-40" disabled={busy||!source} onClick={()=>void run()}>{busy?"Solving scenarios…":"Compare stress scenario"}</button></div>
    <p>Capacity and demand are 0–200% of the selected book. Haircut is a percentage-point change and cost is a basis-point change; resulting inputs must remain within model bounds. Other sources and eligibility stay fixed.</p>
    {busy&&<p role="status">Solving and independently checking both books…</p>}{error&&<p role="alert">{error} No comparison is displayed.</p>}
    {current&&<div data-testid="sxu-stress-comparison" className="space-y-2"><p>Original: {base!.status}{base!.verified?" · verified":" · no verified allocation"} · Scenario: {scenario!.status}{scenario!.verified?" · verified":" · no verified allocation"}</p>
      {comparable?<><div className="overflow-x-auto"><table aria-label="Stress scenario summary" className="w-full min-w-[420px] text-left"><thead><tr><th>Measure</th><th>Original</th><th>Scenario</th></tr></thead><tbody>{([["Coverage",base!.totals!.coverage,scenario!.totals!.coverage],["Demand",base!.totals!.demand,scenario!.totals!.demand],["Shortfall",base!.totals!.shortfall,scenario!.totals!.shortfall],["Annual funding cost",base!.totals!.funding_cost_annual,scenario!.totals!.funding_cost_annual],["Declared lane cost", "lane_cost_annual" in base!.totals! ? base!.totals!.lane_cost_annual : 0, "lane_cost_annual" in scenario!.totals! ? scenario!.totals!.lane_cost_annual : 0],["Annual objective",base!.totals!.objective_annual,scenario!.totals!.objective_annual]] as const).map(([label,a,b])=><tr key={label}><td>{label}</td><td>{fmt(a)}</td><td>{fmt(b)}</td></tr>)}</tbody></table></div>
        <div className="overflow-x-auto"><table aria-label="Stress scenario source draw" className="w-full min-w-[420px] text-left"><thead><tr><th>Source</th><th>Original draw / capacity</th><th>Scenario draw / capacity</th></tr></thead><tbody>{base!.sources.map(row=>{const other=scenario!.sources.find(item=>item.source_id===row.source_id)!;return <tr key={row.source_id}><td>{configuration.sources.find(item=>item.id===row.source_id)?.label} ({row.source_id})</td><td>{fmt(row.used)} / {fmt(row.capacity)}</td><td>{fmt(other.used)} / {fmt(other.capacity)}</td></tr>;})}</tbody></table></div>
        <div className="overflow-x-auto"><table aria-label="Stress scenario use coverage" className="w-full min-w-[420px] text-left"><thead><tr><th>Use</th><th>Original coverage / demand</th><th>Scenario coverage / demand</th></tr></thead><tbody>{base!.uses.map(row=>{const other=scenario!.uses.find(item=>item.use_id===row.use_id)!;return <tr key={row.use_id}><td>{configuration.uses.find(item=>item.id===row.use_id)?.label} ({row.use_id})</td><td>{fmt(row.coverage)} / {fmt(row.demand)}</td><td>{fmt(other.coverage)} / {fmt(other.demand)}</td></tr>;})}</tbody></table></div>
        <p>Draw is nominal; coverage is after haircuts. Differences compare model solutions and do not establish actual funding availability.</p></>:<p role="status">At least one book has no verified allocation; allocation and cost comparisons are withheld.{scenario?.diagnostic?` Scenario hard funding gap: ${fmt(scenario.diagnostic.minimum_hard_gap)}.`:""}</p>}
      <p className="break-all text-2xs">Original request {base!.request_hash} · scenario request {scenario!.request_hash}</p>
    </div>}
  </div></Panel></section>;
}
