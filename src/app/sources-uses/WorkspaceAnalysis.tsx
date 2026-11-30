import { useEffect,useRef,useState } from "react";
import { WorkspaceResilience } from "./WorkspaceResilience";
import { WorkspaceIntraday } from "./WorkspaceIntraday";
import { WorkspaceCollateral } from "./WorkspaceCollateral";
import { WorkspaceCostAttribution } from "./WorkspaceCostAttribution";
import { WorkspaceReverseStress } from "./WorkspaceReverseStress";
import { WorkspaceReview } from "./WorkspaceReview";
import { Panel } from "@/components/ui/Panel";
import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { workspaceRequest } from "@/lib/sourcesUsesClient";
import { analyzeWorkspace,evidenceTemplate,syntheticEvidenceTemplate } from "@/lib/sourcesUsesAnalysisClient";
import { workspaceExampleEvidence } from "@/lib/sourcesUsesWorkspaceExample";
import { COST_DEMO_AS_OF, fundingCostDemoContext, isFundingCostDemoConfiguration } from "@/lib/sourcesUsesCostDemoContext";
import { createRepoDemoContext, matchingDemoEvidenceVariant, matchingRepoDemoEvidence, type RepoDemoEvidenceMatch } from "@/lib/sourcesUsesDemoEvidence";
import { createDailyFundingDemoContext } from "@/lib/sourcesUsesDailyFundingEvidence";
import { createCaseBundle, type CaseBundle } from "@/lib/sourcesUsesCaseBundle";
import type { DataPreflightLineage } from "@/lib/sourcesUsesDataPreflight";

const number=(n:number|null)=>n===null?"Unavailable":n.toLocaleString(undefined,{maximumFractionDigits:6});
function exportJson(name:string,value:unknown) {const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
type Artifact=Awaited<ReturnType<typeof analyzeWorkspace>>;
export function WorkspaceAnalysis({configuration,allowSim,fictionalExample=false,workspaceSample=false,initialContext,sourceMapPacketText,sourceLineage}:{configuration:SourcesUsesConfiguration;allowSim:boolean;fictionalExample?:boolean;workspaceSample?:boolean;initialContext?:string;sourceMapPacketText?:string|null;sourceLineage?:DataPreflightLineage|null}) {
  const [text,setText]=useState(initialContext??""),[saved,setSaved]=useState<{configuration:SourcesUsesConfiguration;text:string;allowSim:boolean;artifact:Artifact}|null>(null),[error,setError]=useState<string|null>(null),[busy,setBusy]=useState(false),[repoMatch,setRepoMatch]=useState<{configuration:SourcesUsesConfiguration;match:RepoDemoEvidenceMatch}|null>(null),[dailyMatch,setDailyMatch]=useState<{configuration:SourcesUsesConfiguration;variant:"base"|"stress"}|null>(null);
  const [caseBundle,setCaseBundle]=useState<CaseBundle|null>(null),[caseBundleIssue,setCaseBundleIssue]=useState("");
  const active=useRef<AbortController|null>(null),generation=useRef(0),latest=useRef({configuration,text,allowSim});latest.current={configuration,text,allowSim};
  useEffect(()=>{generation.current++;active.current?.abort();setSaved(null);setError(null);setBusy(false);setText(initialContext??"");return()=>active.current?.abort();},[configuration,allowSim,initialContext]);
  useEffect(()=>{let current=true;setRepoMatch(null);if(allowSim)void matchingRepoDemoEvidence(configuration).then(match=>{if(current&&match)setRepoMatch({configuration,match});});return()=>{current=false;};},[configuration,allowSim]);
  useEffect(()=>{let current=true;setDailyMatch(null);if(allowSim)void matchingDemoEvidenceVariant(configuration,"daily-funding").then(variant=>{if(current&&variant)setDailyMatch({configuration,variant});});return()=>{current=false;};},[configuration,allowSim]);
  function edit(value:string){generation.current++;active.current?.abort();active.current=null;setText(value);setSaved(null);setError(null);setBusy(false);}
  async function template(kind:"blank"|"sim"|"sample"="blank"){const id=++generation.current;try{const request=await workspaceRequest(configuration,allowSim);if(id!==generation.current)return;const now=new Date().toISOString();edit(JSON.stringify(kind==="sample"?workspaceExampleEvidence(request,now):kind==="sim"?syntheticEvidenceTemplate(request,now):evidenceTemplate(request,now),null,2));}catch(e){setError(e instanceof Error?e.message:"Template unavailable.");}}
  async function loadDemoContext(kind:"cost-declared"|"cost-missing"|"repo-complete"|"repo-missing"|"repo-stale"|"daily-complete"|"daily-partial"|"daily-mismatched"){
    const id=++generation.current;
    active.current?.abort();active.current=null;setSaved(null);setError(null);setBusy(false);
    try{
      const context=kind.startsWith("cost-")
        ?await fundingCostDemoContext(await workspaceRequest(configuration,true),COST_DEMO_AS_OF,kind==="cost-declared"?"declared":"missing")
        :kind.startsWith("daily-")
        ?await createDailyFundingDemoContext(configuration,kind==="daily-complete"?"complete":kind==="daily-partial"?"partial":"mismatched")
        :await createRepoDemoContext(configuration,kind==="repo-complete"?"complete":kind==="repo-missing"?"missing":"stale");
      if(id===generation.current)edit(JSON.stringify(context,null,2));
    }catch(e){if(id===generation.current)setError(e instanceof Error?e.message:"Fictional evidence unavailable.");}
  }
  async function importFile(file:File){const id=++generation.current;active.current?.abort();active.current=null;setSaved(null);setError(null);setBusy(false);try{if(file.size>524288)throw new Error("Evidence file exceeds 512 KiB.");const value=await file.text();if(id===generation.current)edit(value);}catch(e){setError(e instanceof Error?e.message:"Evidence import failed.");}}
  async function analyze(){active.current?.abort();const controller=new AbortController();active.current=controller;setSaved(null);setError(null);setBusy(true);
    try{const artifact=await analyzeWorkspace(configuration,text,controller.signal,allowSim);if(!controller.signal.aborted&&latest.current.configuration===configuration&&latest.current.text===text&&latest.current.allowSim===allowSim)setSaved({configuration,text,allowSim,artifact});}
    catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:"Analysis failed.");}
    finally{if(active.current===controller){active.current=null;setBusy(false);}}
  }
  const artifact=saved?.configuration===configuration&&saved.text===text&&saved.allowSim===allowSim?saved.artifact:null,report=artifact?.result.analysis;
  useEffect(()=>{
    let current=true;
    setCaseBundle(null);
    setCaseBundleIssue("");
    if(artifact)void createCaseBundle(configuration,artifact,sourceMapPacketText?{sourceMapPacketText,sourceLineage:sourceLineage??undefined}:{})
      .then(bundle=>{if(current)setCaseBundle(bundle);})
      .catch(cause=>{if(current)setCaseBundleIssue(cause instanceof Error?cause.message:"This case cannot be bundled.");});
    return()=>{current=false;};
  },[artifact,configuration,sourceMapPacketText,sourceLineage]);
  const costDemo=allowSim&&isFundingCostDemoConfiguration(configuration);
  const repoVariant=allowSim&&repoMatch?.configuration===configuration?repoMatch.match.variant:null;
  const dailyVariant=allowSim&&dailyMatch?.configuration===configuration?dailyMatch.variant:null;
  return <><section aria-label="Source evidence and current plan"><Panel title="Source evidence and current plan" code="ASOF" resizable={false}><div className="space-y-3 p-3 text-xs text-term-text-dim">
    <p>Attach dated capacity, rate, obligation and eligibility evidence to this book. Import a context JSON file or create a template and enter your records. Unknown fields remain empty. A successful check reconciles your claims; it does not independently authenticate their origin.</p>
    <div className="flex flex-wrap items-center gap-2"><button type="button" className="term-btn" onClick={()=>void template()}>Create evidence template</button>{fictionalExample&&<button type="button" className="term-btn" onClick={()=>void template("sim")}>Create fictional SIM evidence example</button>}{workspaceSample&&<button type="button" className="term-btn" onClick={()=>void template("sample")}>Load sample evidence and current plan</button>}{dailyVariant&&<><button type="button" className="term-btn" onClick={()=>void loadDemoContext("daily-complete")}>Load fictional daily funding evidence</button><button type="button" className="term-btn" onClick={()=>void loadDemoContext("daily-partial")}>Load incomplete fictional daily funding evidence</button><button type="button" className="term-btn" onClick={()=>void loadDemoContext("daily-mismatched")}>Load mismatched fictional daily funding evidence</button></>}{costDemo&&<><button type="button" className="term-btn" onClick={()=>void loadDemoContext("cost-declared")}>Load fictional cost evidence and current plan</button><button type="button" className="term-btn" onClick={()=>void loadDemoContext("cost-missing")}>Load fictional cost evidence without movement fee</button></>}{repoVariant&&<><button type="button" className="term-btn" onClick={()=>void loadDemoContext("repo-complete")}>Load fictional repo evidence</button><button type="button" className="term-btn" onClick={()=>void loadDemoContext("repo-missing")}>Load incomplete fictional repo evidence</button><button type="button" className="term-btn" onClick={()=>void loadDemoContext("repo-stale")}>Load mismatched fictional repo evidence</button></>}<label>Import evidence JSON<input aria-label="Import evidence JSON" type="file" accept=".json,application/json" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value="";if(file)void importFile(file);}} /></label><button type="button" className="term-btn disabled:opacity-40" disabled={!text} onClick={()=>{try{exportJson("SXU_evidence_context.json",JSON.parse(text));}catch{setError("Evidence is not valid JSON.");}}}>Export evidence JSON</button></div>
    {workspaceSample&&<p>Fictional SIM book and current plan; amounts are USD millions. Sample evidence dates are invented and originate from this example.</p>}
    {dailyVariant&&<p>Fictional SIM daily funding claims use a fixed invented as-of of 2026-11-27 09:00 UTC; book amounts are USD millions. The incomplete case omits cash capacity, the margin obligation and one eligibility claim. Even with every fictional field supplied, SIM origin remains unverified, so evidence is not qualified as a real balance or funding action. Mismatched evidence is rejected as belonging to another book. No current-plan or timing claim is supplied.</p>}
    {costDemo&&<p>Fictional SIM cost evidence and current allocation are supplied for the unchanged demo book, with a fixed invented as-of of 2026-11-27 09:00 UTC. Book amounts are USD millions, and annual costs are USD millions per year. The comparison models source cost over 30 calendar days; it does not establish a realized saving or a qualified dealer benchmark. Without a movement fee, gross movement and modeled savings remain available, but movement cost and net savings are unavailable.</p>}
    {repoVariant&&<p>Fictional SIM repo evidence includes dated source claims and maturity dates. Missing maturity removes a repo option; mismatched evidence is rejected as belonging to another book. The maturity-cliff book additionally supplies a declared seven-day replacement-facility maturity for the funding-resilience ladder. Neither case authenticates a real counterparty, maturity or facility.</p>}
    {text&&<label className="block">Evidence and current-plan JSON<textarea aria-label="Evidence and current-plan JSON" value={text} onChange={e=>edit(e.target.value)} className="mt-1 h-52 w-full rounded border border-term-border bg-term-panel p-2 font-mono text-2xs" spellCheck={false} /></label>}
    <p className="text-2xs">A newly created generic template's as-of is the time you create it, not a source timestamp. Set the as-of and horizon explicitly. A baseline must use the same book, currency and as-of. Annual costs are scaled by calendar days / 365. Movement fees apply to gross lane changes, including removed and added allocations; a missing fee leaves net savings unavailable.</p>
    <div className="flex flex-wrap gap-2"><button type="button" className="term-btn disabled:opacity-40" disabled={!text||busy} onClick={()=>void analyze()}>{busy?"Checking evidence…":"Analyze evidence and current plan"}</button><button type="button" className="term-btn disabled:opacity-40" disabled={!artifact||busy} onClick={()=>exportJson("SXU_evidence_and_comparison.json",artifact)}>Export analysis JSON</button><button type="button" className="term-btn disabled:opacity-40" disabled={!caseBundle||busy} onClick={()=>caseBundle&&exportJson("SXU_case_bundle.json",caseBundle)}>Export replay case bundle</button></div>
    {artifact&&<p className="text-2xs">Replay bundles require an exact pinned fictional gallery book or an unchanged preflight source-map packet with declared units. Stored results remain historical; importing one requires a fresh explicit solve and analysis. {caseBundleIssue}</p>}
    {busy&&<p role="status">Re-solving and independently checking the evidence and baseline comparison…</p>}
    {error&&<p role="alert" className="text-term-down">{error}</p>}
    {report&&<div className="space-y-2" data-testid="sxu-evidence-report"><p className="font-semibold text-term-text">{report.evidence_summary==="ALL_REPORTED_ORIGIN_UNVERIFIED"?"All required evidence reported; origin unverified":"Evidence incomplete or conflicting"}{report.contains_sim?" · contains SIM":""}</p><p>As-of {report.as_of} · {report.horizon_days} calendar-day horizon</p><p className="break-all text-2xs">Evidence-bound analysis: {report.analysis_hash}</p>
      <div className="overflow-x-auto"><table aria-label="Source evidence timestamps" className="w-full min-w-[850px] text-left text-2xs"><thead><tr><th>Record</th><th>Evidence</th><th>Status</th><th>Origin</th><th>Effective</th><th>Captured</th><th>Expires</th></tr></thead><tbody>{report.evidence.map((e,i)=><tr key={i} className="border-t border-term-border"><td>{[e.source_id,e.use_id].filter(Boolean).join(" → ")}</td><td>{e.kind}</td><td>{e.status}</td><td>{e.evidence?.origin??"Unknown"}</td><td>{e.evidence?.effective_at??"Unknown"}</td><td>{e.evidence?.captured_at??"Unknown"}</td><td>{e.evidence?.expires_at??"Unknown"}</td></tr>)}</tbody></table></div>
      <p>Current-plan comparison: {report.comparison.status.replaceAll("_"," ")}{report.comparison.reason?` · ${report.comparison.reason.replaceAll("_"," ")}`:""}</p>
      {report.comparison.status==="COMPARABLE"?<><p>Baseline annual cost {number(report.comparison.baseline_cost_annual)} · proposed annual cost {number(report.comparison.proposed_cost_annual)} {artifact!.result.solve.currency}</p><p>Modeled savings over horizon {number(report.comparison.modeled_savings_horizon)} · gross movements {number(report.comparison.movement_nominal)} · movement cost {number(report.comparison.movement_cost)} · net modeled savings {number(report.comparison.net_savings_horizon)}</p><div className="overflow-x-auto"><table aria-label="Current versus proposed funding" className="w-full min-w-[450px] text-left text-2xs"><thead><tr><th>Source</th><th>Use</th><th>Current</th><th>Proposed</th><th>Change</th></tr></thead><tbody>{report.comparison.movements.map(m=><tr key={JSON.stringify([m.source_id,m.use_id])}><td>{m.source_id}</td><td>{m.use_id}</td><td>{number(m.current_nominal)}</td><td>{number(m.proposed_nominal)}</td><td>{number(m.delta_nominal)}</td></tr>)}</tbody></table></div></>:<p>No baseline savings are claimed.</p>}
    </div>}
  </div></Panel></section><WorkspaceReview artifact={artifact} allowSim={allowSim} /><WorkspaceResilience configuration={configuration} text={text} allowSim={allowSim} /><WorkspaceIntraday configuration={configuration} allowSim={allowSim} /><WorkspaceCollateral configuration={configuration} allowSim={allowSim} /><WorkspaceCostAttribution configuration={configuration} allowSim={allowSim} /><WorkspaceReverseStress configuration={configuration} allowSim={allowSim} /></>;
}
