import {useEffect,useRef,useState} from "react";
import {Panel} from "@/components/ui/Panel";
import type {SourcesUsesConfiguration} from "@/data/sourcesUses";
import {solveLaneWorkspace} from "@/lib/sourcesUsesLaneClient";
import {runLaneExplanation} from "@/lib/sourcesUsesLaneExplanation";

const number=(n:number)=>n.toLocaleString(undefined,{maximumFractionDigits:6});
type Explanation=Awaited<ReturnType<typeof runLaneExplanation>>;
export function WorkspaceLaneExplanation({configuration,allowSim}:{configuration:SourcesUsesConfiguration;allowSim:boolean}) {
  const [kind,setKind]=useState<"capacity"|"lane_cost">("capacity"),[source,setSource]=useState(configuration.sources[0]?.id??""),[lane,setLane]=useState(""),[change,setChange]=useState("");
  const [saved,setSaved]=useState<{configuration:SourcesUsesConfiguration;allowSim:boolean;kind:string;source:string;lane:string;change:string;result:Explanation}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const active=useRef<AbortController|null>(null),generation=useRef(0),latest=useRef({configuration,allowSim,kind,source,lane,change});latest.current={configuration,allowSim,kind,source,lane,change};
  function reset(){generation.current++;active.current?.abort();active.current=null;setSaved(null);setBusy(false);setError("");}
  useEffect(()=>{reset();setSource(configuration.sources[0]?.id??"");setLane("");setChange("");return()=>{generation.current++;active.current?.abort();};},[configuration,allowSim]);
  async function compare(){
    reset();const id=generation.current,controller=new AbortController(),snapshot=latest.current;active.current=controller;setBusy(true);
    try {
      if(!change.trim()||!Number.isFinite(Number(change)))throw new Error("Enter a numeric nonzero change.");
      const input=kind==="capacity"?{kind:"capacity" as const,source_id:source,change:Number(change)}:(()=>{if(!lane)throw new Error("Select a lane with a declared cost.");const [source_id,use_id]=JSON.parse(lane) as [string,string];return {kind:"lane_cost" as const,source_id,use_id,change_bps:Number(change)};})();
      const base=await solveLaneWorkspace(configuration,controller.signal,allowSim);
      const result=await runLaneExplanation(base.request,base.result,input,async request=>{
        const response=await fetch("/api/sources-uses/solve-v2",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(request),signal:controller.signal});
        if(!response.ok){const body=await response.json().catch(()=>null) as {code?:string}|null;throw new Error(body?.code==="NUMERICAL_RANGE_UNSUPPORTED"?"The changed book exceeds the LP numerical limits.":`What-if solve unavailable or rejected (${response.status}).`);}
        return response.json();
      });
      const current=latest.current;
      if(!controller.signal.aborted&&id===generation.current&&current.configuration===snapshot.configuration&&current.allowSim===snapshot.allowSim&&current.kind===snapshot.kind&&current.source===snapshot.source&&current.lane===snapshot.lane&&current.change===snapshot.change)setSaved({...snapshot,result});
    } catch(cause){if(!controller.signal.aborted&&id===generation.current)setError(cause instanceof Error?cause.message:"What-if explanation unavailable.");}
    finally{if(id===generation.current){active.current=null;setBusy(false);}}
  }
  const result=saved?.configuration===configuration&&saved.allowSim===allowSim&&saved.kind===kind&&saved.source===source&&saved.lane===lane&&saved.change===change?saved.result:null;
  function download(){if(!result)return;const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="SXU_lane_checked_explanation.json";a.click();URL.revokeObjectURL(url);}
  return <section aria-label="Checked allocation explanation"><Panel title="Checked allocation explanation" code="WHY 2" resizable={false}><div className="space-y-3 p-3 text-xs text-term-text-dim">
    <p>Change one source's capacity or one declared lane cost. Compare two freshly solved, independently checked allocations while all other inputs stay fixed. This is a modeled what-if, not proof of funding availability or a recommendation.</p>
    <div className="flex flex-wrap gap-3"><label>What-if input <select aria-label="Explanation input" value={kind} onChange={e=>{reset();setKind(e.target.value as "capacity"|"lane_cost");}} className="border border-term-border bg-term-panel p-1"><option value="capacity">Source capacity</option><option value="lane_cost">Declared lane cost</option></select></label>
      {kind==="capacity"?<label>Funding source <select aria-label="Explanation funding source" value={source} onChange={e=>{reset();setSource(e.target.value);}} className="border border-term-border bg-term-panel p-1">{configuration.sources.map(row=><option key={row.id} value={row.id}>{row.label} ({row.id})</option>)}</select></label>:<label>Declared lane <select aria-label="Explanation declared lane" value={lane} onChange={e=>{reset();setLane(e.target.value);}} className="border border-term-border bg-term-panel p-1"><option value="">Select a declared lane</option>{(configuration.laneCosts??[]).map(row=><option key={JSON.stringify([row.sourceId,row.useId])} value={JSON.stringify([row.sourceId,row.useId])}>{row.sourceId} → {row.useId} · {number(row.costBps)} bps · {row.provenance}</option>)}</select></label>}
      <label>{kind==="capacity"?"Capacity change":"Lane-cost change (bps)"} <input aria-label={kind==="capacity"?"Explanation capacity change":"Explanation lane-cost change"} type="number" step="any" value={change} onChange={e=>{reset();setChange(e.target.value);}} className="w-32 border border-term-border bg-term-panel p-1" /></label><button type="button" className="term-btn disabled:opacity-40" disabled={busy||(kind==="capacity"?!source:!lane)} onClick={()=>void compare()}>{busy?"Checking what-if…":"Compare checked what-if"}</button></div>
    <p>An unreported lane cost cannot be changed here; declare it in the book first. Equal-cost alternatives may also change lanes, so a difference does not prove why an individual lane moved. Priority tiers are solved first and the economic objective second.</p>
    {busy&&<p role="status">Solving and checking both books…</p>}{error&&<p role="alert" className="text-term-down">{error} No substitute comparison is shown.</p>}
    {result&&<div className="space-y-2" data-testid="sxu-lane-explanation"><p className="font-semibold text-term-text">{result.source_mode} · {result.change.kind==="capacity"?`Source ${result.change.source_id} capacity`:`Lane ${result.change.source_id} → ${result.change.use_id} cost`}: {number(result.before)} → {number(result.after)}{result.change.kind==="lane_cost"?" bps":""}</p>
      <p>Coverage {number(result.base_coverage)} → {number(result.variant_coverage)} · shortfall {number(result.base_shortfall)} → {number(result.variant_shortfall)}</p>
      <p>Annual source funding cost {number(result.base_funding_cost_annual)} → {number(result.variant_funding_cost_annual)} · lane cost {number(result.base_lane_cost_annual)} → {number(result.variant_lane_cost_annual)} · shortfall penalty {number(result.base_penalty_annual)} → {number(result.variant_penalty_annual)} · objective {number(result.base_objective_annual)} → {number(result.variant_objective_annual)}</p>
      <p>Priority-stage weighted shortfalls: {result.base_stages.map((row,i)=>`tier ${row.tier} ${number(row.weighted_shortfall)} → ${number(result.variant_stages[i].weighted_shortfall)}`).join(" · ")||"none"}.</p>
      <div className="overflow-x-auto"><table aria-label="Checked what-if funding flows" className="w-full min-w-[520px] text-left"><thead><tr><th>Source</th><th>Use</th><th>Original draw</th><th>Changed draw</th><th>Change</th></tr></thead><tbody>{result.flows.map(row=><tr key={JSON.stringify([row.source_id,row.use_id])}><td>{row.source_id}</td><td>{row.use_id}</td><td>{number(row.before)}</td><td>{number(row.after)}</td><td>{number(row.change)}</td></tr>)}</tbody></table></div>
      <p className="break-all text-2xs">Base request {result.base_request_hash} · plan {result.base_plan_hash}<br/>Changed request {result.variant_request_hash} · plan {result.variant_plan_hash}</p><button type="button" className="term-btn" onClick={download}>Export checked what-if JSON</button><p>The export includes both input books and verified solve results.</p>
    </div>}
  </div></Panel></section>;
}
