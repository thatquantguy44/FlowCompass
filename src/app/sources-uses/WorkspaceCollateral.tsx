import { useEffect, useRef, useState } from "react";
import { Panel } from "@/components/ui/Panel";
import { parseUniqueJson, type SourcesUsesConfiguration } from "@/data/sourcesUses";
import { solveWorkspace, workspaceRequest } from "@/lib/sourcesUsesClient";
import { solveLaneWorkspace, laneWorkspaceRequest } from "@/lib/sourcesUsesLaneClient";
import { laneRequestHash } from "@/lib/sourcesUsesLaneCost";
import { solveRequestHash } from "@/lib/sourcesUsesContract";
import { assessCollateral, type CollateralInput } from "@/lib/sourcesUsesCollateral";
import { COLLATERAL_DEMO_EVIDENCE_VERSION, createCollateralDemoSnapshot, matchingCollateralDemoVariant, type CollateralDemoEvidenceKind } from "@/lib/sourcesUsesCollateralDemoEvidence";

type Artifact = { request: Awaited<ReturnType<typeof workspaceRequest | typeof laneWorkspaceRequest>>; solve: Awaited<ReturnType<typeof solveWorkspace | typeof solveLaneWorkspace>>["result"]; snapshot: CollateralInput; result: Awaited<ReturnType<typeof assessCollateral>> };
const emptyEvidence = () => ({origin:null,effective_at:null,captured_at:null,expires_at:null,provenance:"user_input",reconciliation:"MISSING"});

export function WorkspaceCollateral({configuration,allowSim}:{configuration:SourcesUsesConfiguration;allowSim:boolean}) {
  const [text,setText]=useState(""),[saved,setSaved]=useState<{configuration:SourcesUsesConfiguration;allowSim:boolean;text:string;artifact:Artifact}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null);
  const [collateralDemo,setCollateralDemo]=useState<"base"|"stress"|null>(null);
  const active=useRef<AbortController|null>(null),generation=useRef(0),latest=useRef({configuration,allowSim,text});latest.current={configuration,allowSim,text};
  useEffect(()=>{generation.current++;active.current?.abort();active.current=null;setText("");setSaved(null);setError(null);setBusy(false);return()=>active.current?.abort();},[configuration,allowSim]);
  useEffect(()=>{let current=true;setCollateralDemo(null);if(allowSim)void matchingCollateralDemoVariant(configuration).then(variant=>{if(current)setCollateralDemo(variant);});return()=>{current=false;};},[configuration,allowSim]);
  function edit(value:string){generation.current++;active.current?.abort();active.current=null;setText(value);setSaved(null);setError(null);setBusy(false);}
  async function template(){
    const id=++generation.current;
    try{
      const request=await (configuration.schemaVersion===2 ? laneWorkspaceRequest : workspaceRequest)(configuration,allowSim);
      const snapshot={schema_version:request.api_schema_version==="2.0.0" ? "sxu-collateral/2" : "sxu-collateral/1",configuration_hash:request.configuration_hash,request_hash:await (request.api_schema_version==="2.0.0" ? laneRequestHash(request) : solveRequestHash(request)),snapshot_id:"",as_of:"",currency:request.currency,commitments_complete:false,inventory_evidence:emptyEvidence(),commitments_evidence:emptyEvidence(),
        lots:[{resource_id:"",legal_entity:"",currency:request.currency,market_value:null,aliases:[{system:"",external_id:""}],evidence:emptyEvidence()}],
        commitments:[{claim_id:"",resource_id:"",system:"",market_value:null,evidence:emptyEvidence()}],backed_sources:[],
        assignments:[{assignment_id:"",resource_id:"",source_id:"",market_value:null,haircut_pct:null,eligibility:"UNKNOWN",reuse:"UNKNOWN",delivery:"UNKNOWN",evidence:emptyEvidence()}]};
      if(id===generation.current&&latest.current.configuration===configuration&&latest.current.allowSim===allowSim)edit(JSON.stringify(snapshot,null,2));
    }catch(cause){if(id===generation.current)setError(cause instanceof Error?cause.message:"Template unavailable.");}
  }
  async function importFile(file:File){const id=++generation.current;active.current?.abort();active.current=null;setSaved(null);setError(null);setBusy(false);try{if(file.size>524288)throw new Error("Collateral file exceeds 512 KiB.");const value=await file.text();if(id===generation.current)edit(value);}catch(cause){if(id===generation.current)setError(cause instanceof Error?cause.message:"Collateral import failed.");}}
  async function loadFictionalSnapshot(kind:CollateralDemoEvidenceKind){
    const id=++generation.current;active.current?.abort();active.current=null;setSaved(null);setError(null);setBusy(false);
    try{
      if(!allowSim)throw new Error("Turn SIM on before loading fictional collateral evidence.");
      const snapshot=await createCollateralDemoSnapshot(configuration,kind);
      if(id===generation.current&&latest.current.configuration===configuration&&latest.current.allowSim===allowSim)edit(JSON.stringify(snapshot,null,2));
    }catch(cause){if(id===generation.current)setError(cause instanceof Error?cause.message:"Fictional collateral evidence unavailable.");}
  }
  async function analyze(){
    active.current?.abort();const controller=new AbortController();active.current=controller;setSaved(null);setError(null);setBusy(true);
    try{
      if(new Blob([text]).size>524288)throw new Error("Collateral file exceeds 512 KiB.");
      const snapshot=parseUniqueJson(text) as CollateralInput,solved=await (configuration.schemaVersion===2 ? solveLaneWorkspace : solveWorkspace)(configuration,controller.signal,allowSim);
      const result=await assessCollateral(solved.request,solved.result,snapshot);
      if(!allowSim&&result.contains_sim)throw new Error("This collateral evidence contains SIM records. Turn SIM on to analyze it.");
      if(!controller.signal.aborted&&latest.current.configuration===configuration&&latest.current.allowSim===allowSim&&latest.current.text===text)setSaved({configuration,allowSim,text,artifact:{request:solved.request,solve:solved.result,snapshot,result}});
    }catch(cause){if(!controller.signal.aborted&&latest.current.configuration===configuration&&latest.current.allowSim===allowSim&&latest.current.text===text)setError(cause instanceof Error?cause.message:"Collateral assessment failed.");}
    finally{if(active.current===controller){active.current=null;setBusy(false);}}
  }
  const artifact=saved?.configuration===configuration&&saved.allowSim===allowSim&&saved.text===text?saved.artifact:null;
  function download(){if(!artifact)return;const url=URL.createObjectURL(new Blob([JSON.stringify(artifact,null,2)],{type:"application/json"}));const link=document.createElement("a");link.href=url;link.download="SXU_collateral_handoff.json";link.click();URL.revokeObjectURL(url);}
  return <section aria-label="Collateral availability"><Panel title="Collateral availability" code="COLL" resizable={false}><div className="space-y-3 p-3 text-xs text-term-text-dim">
    <p>Assess the selected verified funding draws against identified lots, declared pledges and lending commitments, eligibility, reuse, delivery and repo haircuts. Lane-cost books use their verified v2 allocation. This checks the supplied common snapshot; it does not access COLL or IBAL automatically.</p>
    <div className="flex flex-wrap items-center gap-2"><button type="button" className="term-btn" onClick={()=>void template()}>Create collateral template</button>{allowSim&&collateralDemo&&<><button type="button" className="term-btn" onClick={()=>void loadFictionalSnapshot("complete")}>Load fictional collateral snapshot</button><button type="button" className="term-btn" onClick={()=>void loadFictionalSnapshot("incomplete")}>Load incomplete fictional collateral snapshot</button></>}<label>Import collateral JSON <input aria-label="Import collateral JSON" type="file" accept=".json,application/json" onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value="";if(file)void importFile(file);}} /></label></div>
    {allowSim&&collateralDemo&&<p className="text-2xs">{COLLATERAL_DEMO_EVIDENCE_VERSION} · Opt-in fictional lot, pledge, eligibility, reuse and delivery claims bound to this unchanged {collateralDemo} book. The book and canned snapshot amounts use the same fictional USD-million scale; the snapshot's USD currency code alone does not encode that scale. Load a snapshot, then explicitly assess the fresh verified draw. The stress snapshot has an existing pledge and higher haircut; incomplete commitment evidence withholds a support claim. No source origin or collateral reservation is authenticated.</p>}
    {text&&<label className="block">Collateral snapshot JSON<textarea aria-label="Collateral snapshot JSON" className="mt-1 h-52 w-full rounded border border-term-border bg-term-panel p-2 font-mono text-2xs" value={text} onChange={event=>edit(event.target.value)} spellCheck={false} /></label>}
    <p className="text-2xs">Complete the blank records, select backed source IDs, and remove unused example rows. Supported system names are COLL, IBAL, SXU and OTHER. All lot and commitment values must use the book's amount scale, currency and one valuation basis; this snapshot format does not encode amount scale. Unknown eligibility, reuse, delivery or evidence blocks a support claim. An assessment is not a reservation or proof that all external commitments were supplied.</p>
    <div className="flex flex-wrap gap-2"><button type="button" className="term-btn disabled:opacity-40" disabled={!text||busy} onClick={()=>void analyze()}>{busy?"Checking collateral…":"Assess collateral"}</button><button type="button" className="term-btn disabled:opacity-40" disabled={!artifact||busy} onClick={download}>Export collateral JSON</button></div>
    {busy&&<p role="status">Re-solving the funding book and reconciling the declared lot snapshot…</p>}{error&&<p role="alert" className="text-term-down">{error}</p>}
    {artifact&&<div data-testid="sxu-collateral-report" className="space-y-2"><p className="font-semibold text-term-text">{artifact.result.status==="INCOMPLETE"?"Incomplete collateral evidence; support unavailable":artifact.result.status==="NO_DRAW"?"No selected funding draw":artifact.result.status==="SUPPORTED"?"Selected draws supported by declared collateral":"Selected draws exceed declared collateral support"}{artifact.result.contains_sim?" · contains SIM":""}</p><p>As-of {artifact.snapshot.as_of} · origin unverified · no reservation made</p>{collateralDemo&&<p>For this fictional demo book, report amounts are interpreted as USD millions. A supplied JSON snapshot has no unit-scale field; verify its scale before using the assessment.</p>}<p className="break-all text-2xs">Plan {artifact.result.plan_hash} · assessment {artifact.result.assessment_hash}</p>
      {artifact.result.issues.length>0&&<ul>{artifact.result.issues.map(issue=><li key={issue}>{issue}</li>)}</ul>}
      {artifact.result.sources.length>0&&<div className="max-w-full overflow-x-auto" role="region" aria-label="Scrollable collateral-backed sources" tabIndex={0}><table aria-label="Collateral-backed funding sources" className="w-full min-w-[560px] text-left text-2xs"><thead><tr><th>Funding source</th><th>Nominal draw</th><th>Assigned value</th><th>Funding support</th><th>Shortfall</th></tr></thead><tbody>{artifact.result.sources.map(row=><tr key={row.source_id} className="border-t border-term-border"><td>{row.source_id}</td><td>{row.nominal_draw_exact}</td><td>{row.collateral_value_exact}</td><td>{row.funding_support_exact}</td><td>{row.shortfall_exact}</td></tr>)}</tbody></table></div>}
      {artifact.result.lots.length>0&&<details><summary>Reconciled lot values</summary><div className="max-w-full overflow-x-auto" role="region" aria-label="Scrollable collateral lot reconciliation" tabIndex={0}><table aria-label="Collateral lot reconciliation" className="w-full min-w-[500px] text-left text-2xs"><thead><tr><th>Resource</th><th>Market value</th><th>Committed</th><th>Assigned</th><th>Remaining</th></tr></thead><tbody>{artifact.result.lots.map(row=><tr key={row.resource_id}><td>{row.resource_id}</td><td>{row.market_value}</td><td>{row.committed_exact}</td><td>{row.assigned_exact}</td><td>{row.remaining_exact}</td></tr>)}</tbody></table></div></details>}
    </div>}
  </div></Panel></section>;
}
