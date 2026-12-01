import { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { adaptFundingLedger, type FundingAdapterResult } from "@/lib/sourcesUsesFundingAdapter";
import { FUNDING_EXAMPLES, fundingExample, type FundingExampleId } from "@/lib/sourcesUsesFundingAdapterExample";
import { runPlatformShowcase, SHOWCASE_STEPS, type ShowcaseStep } from "@/lib/sourcesUsesPlatformShowcase";
import type { ReplayLoad } from "./WorkspaceCaseReplay";

type Showcase = Awaited<ReturnType<typeof runPlatformShowcase>>;
function download(name:string,value:unknown) {
  const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:"application/json"}));
  const link=document.createElement("a");link.href=url;link.download=name;link.click();URL.revokeObjectURL(url);
}

export function WorkspacePlatformShowcase({open,onClose,allowSim,onReplay}:{open:boolean;onClose:()=>void;allowSim:boolean;onReplay:(payload:ReplayLoad)=>void}) {
  const [text,setText]=useState(""),[checked,setChecked]=useState<FundingAdapterResult|null>(null),[error,setError]=useState("");
  const [steps,setSteps]=useState<ShowcaseStep[]>([]),[result,setResult]=useState<Showcase|null>(null),[busy,setBusy]=useState(false);
  const generation=useRef(0),active=useRef<AbortController|null>(null);
  function clear() {generation.current++;active.current?.abort();active.current=null;setChecked(null);setSteps([]);setResult(null);setError("");setBusy(false);}
  useEffect(()=>{clear();setText("");return ()=>{generation.current++;active.current?.abort();};},[open,allowSim]);
  function edit(value:string) {clear();setText(value);}
  async function check() {
    clear();const id=generation.current;setBusy(true);
    try {const value=await adaptFundingLedger(text);if(id===generation.current)setChecked(value);}
    catch {if(id===generation.current)setError("Funding packet check failed; no inputs or allocation were accepted.");}
    finally {if(id===generation.current)setBusy(false);}
  }
  async function run() {
    if(!allowSim || checked?.status!=="READY")return;
    active.current?.abort();const controller=new AbortController();active.current=controller;const id=++generation.current;
    setSteps([]);setResult(null);setError("");setBusy(true);
    const call=async(action:string,payload:unknown)=>{
      if(controller.signal.aborted)throw new Error("Showcase cancelled.");
      const response=await fetch(`/api/sources-uses/${action}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:controller.signal});
      if(!response.ok)throw new Error("The local funding service is unavailable or rejected this step. No complete showcase result is available.");
      return response.json();
    };
    try {
      const output=await runPlatformShowcase(text,{solve:request=>call("solve",request),analyze:request=>call("analyze",request)},step=>{if(id===generation.current&&!controller.signal.aborted)setSteps(prior=>[...prior,step]);});
      if(id===generation.current&&!controller.signal.aborted)setResult(output);
    } catch(cause) {if(id===generation.current&&!controller.signal.aborted)setError(cause instanceof Error?cause.message:"Showcase failed.");}
    finally {if(active.current===controller){active.current=null;setBusy(false);}}
  }
  function replay() {
    if(!result || !allowSim || busy)return;
    onReplay({configuration:result.bundle.normalized_configuration,context:result.bundle.artifact.request.context,containsSim:true,sourceLineage:result.bundle.source.lineage,sourceMapPacketText:result.bundle.source.source_map_packet});
  }
  return <Modal open={open} onClose={onClose} label="Funding platform showcase" className="w-[min(1100px,96vw)] max-h-[90vh] overflow-y-auto rounded-lg border border-term-border bg-term-panel p-4">
    <div className="flex items-start justify-between gap-3"><div><h2 className="text-base font-semibold text-term-text">Funding platform showcase</h2><p className="mt-1 text-xs text-term-text-dim">A short fictional funding workflow: source packet → verified allocation → stress decisions → timing → explanation → replay.</p></div><button type="button" className="term-btn" onClick={onClose}>Close showcase</button></div>
    <div className="mt-4 space-y-4 text-xs text-term-text-dim">
      <p>SIM only. The adapter uses individual USD; gallery scenarios use USD millions. Each case has its own units and inputs. Source origin is unauthenticated; no live provider or funding action is connected.</p>
      {!allowSim && <p role="alert">Turn SIM on before loading or running the fictional showcase.</p>}
      <section aria-label="Funding adapter contract" className="space-y-3 rounded border border-term-border p-3">
        <h3 className="font-semibold text-term-text">1. Prove the funding-data contract</h3><p>Inspect stable record IDs, native units, evidence clocks, explicit eligibility and the fictional reconciliation control. A successful check confirms internal consistency; it does not authenticate the source.</p>
        <label className="block">Funding packet example <select aria-label="Funding packet example" disabled={!allowSim} defaultValue="" className="term-input" onChange={event=>{if(event.target.value)edit(JSON.stringify(fundingExample(event.target.value as FundingExampleId),null,2));}}><option value="">Choose an opt-in example</option>{FUNDING_EXAMPLES.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
        <label className="block">Funding ledger JSON<textarea aria-label="Funding ledger JSON" value={text} onChange={event=>edit(event.target.value)} className="mt-1 h-44 w-full rounded border border-term-border bg-term-panel-2 p-2 font-mono text-2xs" spellCheck={false} /></label>
        <button type="button" className="term-btn disabled:opacity-40" disabled={!allowSim||!text||busy} onClick={()=>void check()}>Check funding packet</button>
        {checked && <div data-testid="funding-adapter-result" className="space-y-2"><p className="font-semibold text-term-text">{checked.status==="READY"?"Adapter ready · origin unauthenticated · contains SIM":"Adapter rejected · no normalized inputs or allocation"}</p>
          {checked.findings.map((finding,index)=><p key={index} className="break-words">{finding.code} · {finding.path} · {finding.message}</p>)}
          {checked.status==="READY" && <><p className="break-all text-2xs">Export {checked.receipt.export_id} · control {checked.receipt.control_id} · as-of {checked.receipt.as_of} · unit {checked.receipt.amount_unit}, scale 1</p><p className="break-all text-2xs">Population {checked.receipt.population_hash} · configuration {checked.receipt.configuration_hash}</p><div className="flex flex-wrap gap-2"><button type="button" className="term-btn" onClick={()=>download("SXU_adapter_receipt.json",checked.receipt)}>Export adapter receipt</button><button type="button" className="term-btn" onClick={()=>download("SXU_adapter_source_map.json",JSON.parse(checked.sourceMapPacketText))}>Export normalized source packet</button></div></>}
        </div>}
      </section>
      <section aria-label="Guided funding showcase" className="space-y-3 rounded border border-term-border p-3">
        <h3 className="font-semibold text-term-text">2. Run the platform story</h3><p>Every allocation is freshly solved and checked. Earlier completed steps remain visible if a later step fails; complete exports require the entire run to finish.</p>
        <button type="button" className="term-btn disabled:opacity-40" disabled={!allowSim||checked?.status!=="READY"||busy} onClick={()=>void run()}>{busy?"Running showcase…":"Run funding showcase"}</button>
        {busy && <p role="status">Checking funding inputs and running the local model service…</p>}
        {error && <p role="alert" className="text-term-down">{error}</p>}
        <ol className="space-y-2">{SHOWCASE_STEPS.map(([id,title])=>{const step=steps.find(row=>row.id===id);return <li key={id} className="rounded border border-term-border p-2"><p className="font-semibold text-term-text">{title} · {step?"Verified":"Pending"}</p>{step && <p className="mt-1" data-testid={`showcase-${id}`}>{step.summary}</p>}</li>;})}</ol>
        {result && <div data-testid="funding-showcase-complete" className="space-y-2"><p className="font-semibold text-term-text">Showcase complete · all seven steps checked · contains SIM</p><div className="overflow-x-auto"><table aria-label="Verified adapter funding recommendation" className="w-full min-w-[400px] text-left text-xs"><thead><tr><th>Source</th><th>Use</th><th>Allocated individual USD</th></tr></thead><tbody>{result.bundle.artifact.result.solve.flows.map(flow=><tr key={`${flow.source_id}-${flow.use_id}`} className="border-t border-term-border"><td>{flow.source_id}</td><td>{flow.use_id}</td><td>{flow.nominal.toLocaleString("en-US")}</td></tr>)}</tbody></table></div><p>The replay bundle is historical. Loading it copies inputs and requires a fresh workspace solve.</p><div className="flex flex-wrap gap-2"><button type="button" className="term-btn" onClick={()=>download("SXU_platform_showcase.json",result)}>Export showcase evidence</button><button type="button" className="term-btn" onClick={()=>download("SXU_showcase_case_bundle.json",result.bundle)}>Export replay bundle</button><button type="button" className="term-btn" onClick={replay}>Load replay inputs into workspace</button></div></div>}
      </section>
    </div>
  </Modal>;
}
