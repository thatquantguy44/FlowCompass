import { useEffect, useRef, useState } from "react";
import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { solveWorkspace } from "@/lib/sourcesUsesClient";
import { Panel } from "@/components/ui/Panel";
import { runCapacityExplanation } from "@/lib/sourcesUsesExplanation";
import { WorkspaceResultVisuals } from "./WorkspaceResultVisuals";
import { WorkspaceLaneSolver } from "./WorkspaceLaneSolver";
import { WorkspaceStress } from "./WorkspaceStress";

type Artifact = Awaited<ReturnType<typeof solveWorkspace>>;
const number = (v:number) => v.toLocaleString(undefined,{maximumFractionDigits:6});
function download(name:string, value:unknown) {
  const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:"application/json"}));
  const link=document.createElement("a");link.href=url;link.download=name;link.click();URL.revokeObjectURL(url);
}

function WorkspaceSolverV1({configuration,allowSim}:{configuration:SourcesUsesConfiguration;allowSim:boolean}) {
  const [saved,setSaved]=useState<{configuration:SourcesUsesConfiguration;allowSim:boolean;artifact:Artifact}|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null);
  const active=useRef<AbortController|null>(null),latest=useRef({configuration,allowSim});
  latest.current={configuration,allowSim};
  useEffect(()=>{active.current?.abort();active.current=null;setSaved(null);setError(null);setBusy(false);return()=>active.current?.abort();},[configuration,allowSim]);
  async function solve() {
    active.current?.abort();const controller=new AbortController();active.current=controller;
    setSaved(null);setError(null);setBusy(true);
    try {
      const artifact=await solveWorkspace(configuration,controller.signal,allowSim);
      if (!controller.signal.aborted && latest.current.configuration===configuration && latest.current.allowSim===allowSim) setSaved({configuration,allowSim,artifact});
    } catch(cause) {if(!controller.signal.aborted && latest.current.configuration===configuration)setError(cause instanceof Error?cause.message:"Solve failed.");}
    finally {if(active.current===controller){active.current=null;setBusy(false);}}
  }
  const artifact=saved?.configuration===configuration && saved.allowSim===allowSim?saved.artifact:null;
  const result=artifact?.result;
  return <><section aria-label="Workspace funding solver"><Panel title="Workspace funding solver" code="LP" resizable={false}>
    <div className="space-y-3 p-3 text-xs text-term-text-dim">
      <p>Run a verified single-currency continuous LP on this configuration. Amounts are native currency units. Only explicitly allowed lanes can fund obligations. Positive minimum tickets and lot sizes require MIP.</p>
      <p className="text-2xs">The objective is annual funding cost plus soft-use shortfall penalties, with lexicographic priority. Bid rates, tenor premiums, idle penalties and movement costs are not included in this first LP. Source evidence remains user supplied.</p>
      <div className="flex flex-wrap gap-2"><button type="button" className="term-btn disabled:opacity-40" disabled={busy} onClick={()=>void solve()}>{busy?"Solving funding book…":"Solve funding book"}</button><button type="button" className="term-btn disabled:opacity-40" disabled={!artifact || busy} onClick={()=>download("SXU_workspace_result.json",artifact)}>Export solve JSON</button></div>
      {busy && <p role="status">Solving and checking source capacity, coverage, priority stages and cost…</p>}
      {error && <p role="alert" className="text-term-down">{error} No substitute allocation is displayed.</p>}
      {result && <div className="space-y-2" data-testid="sxu-workspace-result">
        <p className="font-semibold text-term-text">{result.source_mode} · {result.currency} · {result.status === "optimal" && result.verified?"Verified LP allocation":`No allocation · ${result.status}`}</p>
        <p className="break-all text-2xs">Configuration: {result.configuration_hash} · request: {result.request_hash}</p>
        <p className="text-2xs">{result.model_version} · {number(result.solver.runtime_seconds*1000)} ms · Model output for review; no trades or facility draws are executed.</p>
        {result.status==="optimal" && result.totals && <>
          <p>Coverage {number(result.totals.coverage)} / {number(result.totals.demand)} · annual objective {number(result.totals.objective_annual)} {result.currency} · annual funding cost {number(result.totals.funding_cost_annual)} · unmet demand {number(result.totals.shortfall)}</p>
          <p>Internalization: {result.totals.internalization_rate===null?"Unavailable":`${number(result.totals.internalization_rate*100)}%`} · unclassified coverage {number(result.totals.unclassified_coverage)}</p>
          <div className="overflow-x-auto" role="region" aria-label="Scrollable verified funding flows" tabIndex={0}><table aria-label="Verified funding flows" className="w-full min-w-[450px] text-left text-2xs"><thead><tr><th>Source</th><th>Use</th><th>Nominal flow</th><th>Eligible coverage</th></tr></thead><tbody>{result.flows.map((flow)=><tr className="border-t border-term-border" key={JSON.stringify([flow.source_id,flow.use_id])}><td>{configuration.sources.find((s)=>s.id===flow.source_id)?.label}</td><td>{configuration.uses.find((u)=>u.id===flow.use_id)?.label}</td><td>{number(flow.nominal)}</td><td>{number(flow.coverage)}</td></tr>)}</tbody></table></div>
          <WorkspaceResultVisuals configuration={configuration} request={artifact!.request} result={result} />
          <details><summary>Source capacity and conditional LP shadow prices</summary><ul>{result.sources.map((s)=><li key={s.source_id}>{s.source_id}: used {number(s.used)} / {number(s.capacity)}; idle {number(s.idle)}; final-stage cost sensitivity per capacity unit {s.shadow_price===null?"unavailable":number(s.shadow_price)}</li>)}</ul><p>Final economic-stage duals hold earlier tier optima fixed. They describe local LP sensitivity.</p></details>
        </>}
        {result.diagnostic && <p role="alert">Infeasible hard obligations: minimum uncovered demand {number(result.diagnostic.minimum_hard_gap)} {result.currency}. {result.diagnostic.uses.filter((u)=>u.gap>0).map((u)=>`${u.use_id}: ${number(u.gap)}`).join("; ")} Diagnostic only; no partial allocation is shown.</p>}
      </div>}
    </div>
  </Panel></section><WorkspaceStress configuration={configuration} allowSim={allowSim} /><CapacityExplanation configuration={configuration} allowSim={allowSim} /></>;
}


type Explanation=Awaited<ReturnType<typeof runCapacityExplanation>>;
function CapacityExplanation({configuration,allowSim}:{configuration:SourcesUsesConfiguration;allowSim:boolean}) {
  const [source,setSource]=useState(configuration.sources[0]?.id??""),[change,setChange]=useState(""),[saved,setSaved]=useState<Explanation|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const active=useRef<AbortController|null>(null),generation=useRef(0),latest=useRef({configuration,allowSim});latest.current={configuration,allowSim};
  function reset(){generation.current++;active.current?.abort();active.current=null;setSaved(null);setBusy(false);setError("");}
  useEffect(()=>{reset();setSource(configuration.sources[0]?.id??"");setChange("");return()=>{generation.current++;active.current?.abort();};},[configuration,allowSim]);
  async function compare(){
    reset();const id=generation.current,controller=new AbortController();active.current=controller;setBusy(true);
    try{
      if(!change.trim()||!Number.isFinite(Number(change)))throw new Error("Enter a numeric, nonzero capacity change.");
      const base=await solveWorkspace(configuration,controller.signal,allowSim);
      const result=await runCapacityExplanation(base.request,base.result,source,Number(change),async request=>{
        const response=await fetch("/api/sources-uses/solve",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(request),signal:controller.signal});
        if(!response.ok)throw new Error(`What-if solve unavailable (${response.status}).`);return response.json();
      });
      if(!controller.signal.aborted&&id===generation.current&&latest.current.configuration===configuration&&latest.current.allowSim===allowSim)setSaved(result);
    }catch(cause){if(!controller.signal.aborted&&id===generation.current)setError(cause instanceof Error?cause.message:"What-if explanation unavailable.");}
    finally{if(id===generation.current){active.current=null;setBusy(false);}}
  }
  return <section aria-label="Checked capacity explanation"><Panel title="Checked capacity explanation" code="WHY" resizable={false}><div className="space-y-3 p-3 text-xs text-term-text-dim">
    <p>Change one source's capacity and compare two freshly solved, independently verified allocations. All other book inputs stay fixed. This is a modeled what-if, not proof of actual availability, permission or a funding recommendation.</p>
    <div className="flex flex-wrap gap-3"><label>Funding source <select aria-label="Funding source" value={source} onChange={event=>{reset();setSource(event.target.value);}} className="border border-term-border bg-term-panel p-1">{configuration.sources.map(row=><option key={row.id} value={row.id}>{row.label} ({row.id})</option>)}</select></label><label>Capacity change <input aria-label="Capacity change" type="number" value={change} onChange={event=>{reset();setChange(event.target.value);}} className="w-36 border border-term-border bg-term-panel p-1" /></label><button type="button" className="term-btn disabled:opacity-40" disabled={busy||!source} onClick={()=>void compare()}>{busy?"Checking what-if…":"Compare capacity what-if"}</button></div>
    <p>Use a positive amount for more capacity or a negative amount for less, in the book's native units. The model solves soft tiers first and then annual cost; final-stage shadow prices are conditional on fixed tier optima and are not guaranteed savings. Equal-cost alternatives may also change lanes, so the comparison does not prove why any individual lane moved.</p>
    {busy&&<p role="status">Solving and checking both books…</p>}{error&&<p role="alert" className="text-term-down">{error} No substitute comparison is shown.</p>}
    {saved&&<div className="space-y-2" data-testid="sxu-capacity-explanation"><p className="font-semibold text-term-text">{saved.source_mode} · {saved.source_id}: capacity {number(saved.original_capacity)} → {number(saved.changed_capacity)}</p><p>Coverage {number(saved.base_coverage)} → {number(saved.variant_coverage)} · shortfall {number(saved.base_shortfall)} → {number(saved.variant_shortfall)}</p><p>Annual funding cost {number(saved.base_funding_cost_annual)} → {number(saved.variant_funding_cost_annual)} · change {number(saved.funding_cost_change_annual)}. Objective including shortfall penalties {number(saved.base_objective_annual)} → {number(saved.variant_objective_annual)}.</p><p>Priority-stage weighted shortfalls: {saved.base_stages.map((row,i)=>`tier ${row.tier} ${number(row.weighted_shortfall)} → ${number(saved.variant_stages[i].weighted_shortfall)}`).join(" · ")||"none"}.</p><div className="overflow-x-auto"><table aria-label="Capacity what-if funding flows" className="w-full min-w-[520px] text-left text-2xs"><thead><tr><th>Source</th><th>Use</th><th>Original draw</th><th>Changed draw</th><th>Change</th></tr></thead><tbody>{saved.flows.map(row=><tr key={JSON.stringify([row.source_id,row.use_id])}><td>{row.source_id}</td><td>{row.use_id}</td><td>{number(row.before)}</td><td>{number(row.after)}</td><td>{number(row.change)}</td></tr>)}</tbody></table></div><p className="break-all text-2xs">Base request {saved.base_request_hash} · plan {saved.base_plan_hash}<br />Changed request {saved.variant_request_hash} · plan {saved.variant_plan_hash}</p><button type="button" className="term-btn" onClick={()=>download("SXU_capacity_what_if.json",saved)}>Export what-if JSON</button><p>The export includes both funding books and solve results.</p></div>}
  </div></Panel></section>;
}

export function WorkspaceSolver(props:{configuration:SourcesUsesConfiguration;allowSim:boolean}) {
  return props.configuration.schemaVersion===2 ? <WorkspaceLaneSolver {...props}/> : <WorkspaceSolverV1 {...props}/>;
}
