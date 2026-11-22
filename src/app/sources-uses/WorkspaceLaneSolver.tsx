import {useEffect,useRef,useState} from "react";
import {Panel} from "@/components/ui/Panel";
import type {SourcesUsesConfiguration} from "@/data/sourcesUses";
import {solveLaneWorkspace} from "@/lib/sourcesUsesLaneClient";
import {WorkspaceResultVisuals} from "./WorkspaceResultVisuals";
import {WorkspaceLaneExplanation} from "./WorkspaceLaneExplanation";
import {WorkspaceStress} from "./WorkspaceStress";
const number=(n:number)=>n.toLocaleString(undefined,{maximumFractionDigits:6});
type Artifact=Awaited<ReturnType<typeof solveLaneWorkspace>>;
export function WorkspaceLaneSolver({configuration,allowSim}:{configuration:SourcesUsesConfiguration;allowSim:boolean}){
  const [saved,setSaved]=useState<{configuration:SourcesUsesConfiguration;allowSim:boolean;artifact:Artifact}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const active=useRef<AbortController|null>(null),revision=useRef(0);
  useEffect(()=>{revision.current++;active.current?.abort();active.current=null;setSaved(null);setBusy(false);setError("");return()=>{revision.current++;active.current?.abort();};},[configuration,allowSim]);
  async function solve(){
    const id=++revision.current;active.current?.abort();const controller=new AbortController();active.current=controller;setBusy(true);setError("");setSaved(null);
    try{const result=await solveLaneWorkspace(configuration,controller.signal,allowSim);if(id===revision.current&&!controller.signal.aborted)setSaved({configuration,allowSim,artifact:result});}
    catch(cause){if(id===revision.current&&!controller.signal.aborted)setError(cause instanceof Error?cause.message:"Solve failed.");}
    finally{if(id===revision.current){active.current=null;setBusy(false);}}
  }
  const artifact=saved?.configuration===configuration&&saved.allowSim===allowSim?saved.artifact:null;
  function download(){if(!artifact)return;const url=URL.createObjectURL(new Blob([JSON.stringify(artifact,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="SXU_lane_cost_result.json";a.click();URL.revokeObjectURL(url);}
  const result=artifact?.result;
  return <><section aria-label="Workspace funding solver"><Panel title="Workspace funding solver" code="LP 2" resizable={false}><div className="space-y-3 p-3 text-xs text-term-text-dim">
    <p>Fresh single-currency solve with declared lane costs, explicit eligibility and lexicographic priority. Each undeclared lane assumes zero incremental cost for this model; its cost remains unreported.</p>
    <div className="flex gap-2"><button type="button" className="term-btn" disabled={busy} onClick={()=>void solve()}>{busy?"Solving funding book…":"Solve funding book"}</button><button type="button" className="term-btn disabled:opacity-40" disabled={!artifact} onClick={download}>Export solve JSON</button></div>
    {error&&<p role="alert">{error} No substitute allocation is displayed.</p>}
    {result&&<div className="space-y-2" data-testid="sxu-workspace-result"><p className="font-semibold text-term-text">{result.source_mode} · {result.currency} · {result.verified?"Verified LP allocation":`No allocation · ${result.status}`}</p><p className="break-all">Configuration {result.configuration_hash} · request {result.request_hash}</p>
      {result.verified&&result.totals&&<><p>Coverage {number(result.totals.coverage)} / {number(result.totals.demand)} · annual source cost {number(result.totals.funding_cost_annual)} · declared lane cost {number(result.totals.lane_cost_annual)} · objective {number(result.totals.objective_annual)}</p><div className="overflow-x-auto"><table aria-label="Verified funding flows" className="w-full min-w-[450px] text-left"><thead><tr><th>Source</th><th>Use</th><th>Nominal</th><th>Coverage</th><th>Lane cost</th></tr></thead><tbody>{result.flows.map(flow=>{const lane=artifact!.request.lane_costs.find(row=>row.source_id===flow.source_id&&row.use_id===flow.use_id);return <tr key={JSON.stringify([flow.source_id,flow.use_id])}><td>{flow.source_id}</td><td>{flow.use_id}</td><td>{number(flow.nominal)}</td><td>{number(flow.coverage)}</td><td>{lane?`${number(lane.cost_bps)} bps · ${lane.provenance}`:"Not reported; modeled as 0"}</td></tr>;})}</tbody></table></div><WorkspaceResultVisuals configuration={configuration} request={artifact!.request} result={result}/></>}
      {result.diagnostic&&<p role="alert">Hard funding gap {number(result.diagnostic.minimum_hard_gap)} {result.currency}; no allocation shown.</p>}
    </div>}
  </div></Panel></section><WorkspaceStress configuration={configuration} allowSim={allowSim}/><WorkspaceLaneExplanation configuration={configuration} allowSim={allowSim}/></>;
}
