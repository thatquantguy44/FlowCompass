import { useEffect, useState } from "react";
import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { Panel } from "@/components/ui/Panel";

export function WorkspaceLaneCosts({configuration,update,allowSim}:{configuration:SourcesUsesConfiguration;update:(mutator:(value:SourcesUsesConfiguration)=>SourcesUsesConfiguration)=>void;allowSim:boolean}) {
  const [source,setSource]=useState(""),[use,setUse]=useState(""),[cost,setCost]=useState(""),[origin,setOrigin]=useState<"user_input"|"sim">("user_input"),[error,setError]=useState("");
  const allowed=configuration.compatibility.filter(row=>row.status==="allowed" && configuration.sources.some(s=>s.id===row.sourceId) && configuration.uses.some(u=>u.id===row.useId));
  useEffect(()=>{setSource("");setUse("");setCost("");setError("");},[configuration.id]);
  function save(){
    const value=Number(cost);
    if(!source || !use || !allowed.some(row=>row.sourceId===source&&row.useId===use) || !cost.trim() || !Number.isFinite(value) || value<0 || value>1e7){setError("Choose an allowed pair and enter a finite non-negative cost up to 10,000,000 bps.");return;}
    if(origin==="sim"&&!allowSim){setError("Turn SIM on to declare a fictional lane cost.");return;}
    update(current=>({...current,schemaVersion:2,laneCosts:[...(current.laneCosts??[]).filter(row=>row.sourceId!==source||row.useId!==use),{sourceId:source,useId:use,costBps:value,provenance:origin}]}));setCost("");setError("");
  }
  return <section aria-label="Declared funding lane costs"><Panel title="Declared funding lane costs" code="LANE" resizable={false}><div className="space-y-3 p-3 text-xs text-term-text-dim">
    <p>Add an annual basis-point charge to a specific explicitly allowed source → use lane. The charge applies to nominal flow. An unreported lane assumes zero incremental cost for modeling; that does not mean a zero cost was reported.</p>
    {configuration.schemaVersion===1?<button type="button" className="term-btn" onClick={()=>update(current=>({...current,schemaVersion:2,laneCosts:[]}))}>Enable declared lane costs</button>:<>
      <p>Version 2 · {configuration.laneCosts?.length??0} declared lane costs. Explicit zero and absent are retained distinctly in the book and its identity.</p>
      <div className="flex flex-wrap items-end gap-2"><label>Allowed lane <select aria-label="Lane cost pair" value={source&&use?JSON.stringify([source,use]):""} onChange={e=>{if(!e.target.value){setSource("");setUse("");return;}const [s,u]=JSON.parse(e.target.value);setSource(s);setUse(u);}} className="ml-1 border border-term-border bg-term-panel p-1"><option value="">Select an allowed lane</option>{allowed.map(row=><option key={JSON.stringify([row.sourceId,row.useId])} value={JSON.stringify([row.sourceId,row.useId])}>{configuration.sources.find(s=>s.id===row.sourceId)?.label} → {configuration.uses.find(u=>u.id===row.useId)?.label}</option>)}</select></label>
        <label>Annual cost (bps) <input aria-label="Lane cost bps" type="number" min="0" step="any" value={cost} onChange={e=>setCost(e.target.value)} className="w-28 border border-term-border bg-term-panel p-1" /></label>
        <label>Origin <select aria-label="Lane cost origin" value={origin} onChange={e=>setOrigin(e.target.value as "user_input"|"sim")} className="border border-term-border bg-term-panel p-1"><option value="user_input">User supplied</option><option value="sim" disabled={!allowSim}>Fictional SIM</option></select></label><button type="button" className="term-btn" onClick={save}>Save lane cost</button></div>
      {error&&<p role="alert">{error}</p>}
      {!!configuration.laneCosts?.length&&<div className="overflow-x-auto"><table aria-label="Declared lane costs" className="w-full min-w-[400px] text-left"><thead><tr><th>Source</th><th>Use</th><th>Annual bps</th><th>Origin</th><th /></tr></thead><tbody>{configuration.laneCosts.map(row=><tr key={JSON.stringify([row.sourceId,row.useId])}><td>{row.sourceId}</td><td>{row.useId}</td><td>{row.costBps}</td><td>{row.provenance==="sim"?"Fictional SIM":"User supplied"}</td><td><button type="button" className="term-btn" aria-label={`Remove lane cost ${row.sourceId} to ${row.useId}`} onClick={()=>update(current=>({...current,laneCosts:(current.laneCosts??[]).filter(item=>item.sourceId!==row.sourceId||item.useId!==row.useId)}))}>Remove</button></td></tr>)}</tbody></table></div>}
    </>}
  </div></Panel></section>;
}
