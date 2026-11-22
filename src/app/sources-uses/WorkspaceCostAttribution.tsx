import { useEffect, useRef, useState } from "react";
import { Panel } from "@/components/ui/Panel";
import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { fetchQualifiedBenchmarks, type QualifiedBenchmarkResponse } from "@/lib/benchmarkQualified";
import { solveLaneWorkspace, laneWorkspaceRequest } from "@/lib/sourcesUsesLaneClient";
import { laneRequestHash } from "@/lib/sourcesUsesLaneCost";
import { solveWorkspace, workspaceRequest } from "@/lib/sourcesUsesClient";
import { solveRequestHash } from "@/lib/sourcesUsesContract";
import { attributeFundingCosts, type CostAttributionInput } from "@/lib/sourcesUsesCostAttribution";

type Artifact={request:Awaited<ReturnType<typeof workspaceRequest>>|Awaited<ReturnType<typeof laneWorkspaceRequest>>;solve:Awaited<ReturnType<typeof solveWorkspace>>["result"]|Awaited<ReturnType<typeof solveLaneWorkspace>>["result"];terms:CostAttributionInput;result:Awaited<ReturnType<typeof attributeFundingCosts>>};
const emptyEvidence=()=>({origin:null,effective_at:null,captured_at:null,expires_at:null,provenance:"user_input",reconciliation:"MISSING"});
const labels:Record<string,string>={benchmark:"Benchmark",desk_spread:"Desk spread",tenor:"Tenor",haircut:"Haircut",entity_transfer:"Entity transfer",contingency:"Contingency",lane_cost:"Declared lane cost",funding_cost:"Funding cost",shortfall_penalty:"Soft shortfall penalty",objective:"Total objective"};
const number=(n:number)=>n.toLocaleString(undefined,{maximumFractionDigits:6});
export function WorkspaceCostAttribution({configuration,allowSim}:{configuration:SourcesUsesConfiguration;allowSim:boolean}) {
  const [text,setText]=useState(""),[saved,setSaved]=useState<{configuration:SourcesUsesConfiguration;allowSim:boolean;text:string;artifact:Artifact}|null>(null),[board,setBoard]=useState<QualifiedBenchmarkResponse|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null);
  const active=useRef<AbortController|null>(null),generation=useRef(0),latest=useRef({configuration,allowSim,text});latest.current={configuration,allowSim,text};
  useEffect(()=>{generation.current++;active.current?.abort();active.current=null;setText("");setSaved(null);setBoard(null);setError(null);setBusy(false);return()=>active.current?.abort();},[configuration,allowSim]);
  function edit(value:string){generation.current++;active.current?.abort();active.current=null;setText(value);setSaved(null);setBoard(null);setError(null);setBusy(false);}
  async function template(){const id=++generation.current;try{const request=await (configuration.schemaVersion===2?laneWorkspaceRequest:workspaceRequest)(configuration,allowSim),terms={schema_version:"sxu-cost-attribution/1",configuration_hash:request.configuration_hash,request_hash:request.api_schema_version === "2.0.0" ? await laneRequestHash(request) : await solveRequestHash(request),horizon_days:null,sources:request.configuration.sources.map(s=>({source_id:s.id,benchmark_id:null,desk_spread_bps:null,tenor_bps:null,haircut_bps:null,entity_transfer_bps:null,contingency_bps:null,evidence:emptyEvidence()}))};if(id===generation.current&&latest.current.configuration===configuration&&latest.current.allowSim===allowSim)edit(JSON.stringify(terms,null,2));}catch(cause){if(id===generation.current)setError(cause instanceof Error?cause.message:"Template unavailable.");}}
  async function importFile(file:File){const id=++generation.current;active.current?.abort();active.current=null;setSaved(null);setBoard(null);setError(null);setBusy(false);try{if(file.size>524288)throw new Error("Terms file exceeds 512 KiB.");const value=await file.text();if(id===generation.current)edit(value);}catch(cause){if(id===generation.current)setError(cause instanceof Error?cause.message:"Terms import failed.");}}
  async function load(){
    const id=++generation.current;active.current?.abort();const controller=new AbortController();active.current=controller;setSaved(null);setBoard(null);setError(null);setBusy(true);
    try{const response=await fetchQualifiedBenchmarks(controller.signal);if(!controller.signal.aborted&&id===generation.current)setBoard(response);}
    catch(cause){if(!controller.signal.aborted&&id===generation.current)setError(cause instanceof Error?cause.message:"Qualified benchmarks unavailable.");}
    finally{if(active.current===controller){active.current=null;setBusy(false);}}
  }
  async function analyze(){
    const id=++generation.current;active.current?.abort();const controller=new AbortController();active.current=controller;setSaved(null);setBoard(null);setError(null);setBusy(true);
    try{
      if(new Blob([text]).size>524288)throw new Error("Terms file exceeds 512 KiB.");
      const terms:CostAttributionInput=JSON.parse(text);
      const benchmarks=await fetchQualifiedBenchmarks(controller.signal);
      if(benchmarks.source!=="DB")throw new Error("Qualified benchmarks unavailable.");
      const solved=await (configuration.schemaVersion===2?solveLaneWorkspace:solveWorkspace)(configuration,controller.signal,allowSim);
      const result=await attributeFundingCosts(solved.request,solved.result,terms,benchmarks);
      if(!allowSim&&result.contains_sim)throw new Error("These funding terms contain SIM records. Turn SIM on to analyze them.");
      if(!controller.signal.aborted&&id===generation.current&&latest.current.configuration===configuration&&latest.current.allowSim===allowSim&&latest.current.text===text){setBoard(benchmarks);setSaved({configuration,allowSim,text,artifact:{request:solved.request,solve:solved.result,terms,result}});}
    }catch(cause){if(!controller.signal.aborted&&id===generation.current&&latest.current.configuration===configuration&&latest.current.allowSim===allowSim&&latest.current.text===text)setError(cause instanceof Error?cause.message:"Cost attribution unavailable.");controller.abort();}
    finally{if(active.current===controller){active.current=null;setBusy(false);}}
  }
  const artifact=saved?.configuration===configuration&&saved.allowSim===allowSim&&saved.text===text?saved.artifact:null;
  function download(){if(!artifact)return;const url=URL.createObjectURL(new Blob([JSON.stringify(artifact,null,2)],{type:"application/json"}));const link=document.createElement("a");link.href=url;link.download="SXU_funding_cost_attribution.json";link.click();URL.revokeObjectURL(url);}
  return <section aria-label="Funding-cost attribution"><Panel title="Funding-cost attribution" code="COST" resizable={false}><div className="space-y-3 p-3 text-xs text-term-text-dim">
    <p>Compare each verified funding draw with a selected qualified BMRK/BRA reference and separately supplied firm spread, tenor, haircut, entity-transfer and contingency terms. Components must equal the book's source cost; missing terms remain unknown. Declared lane costs are shown separately, and an unreported cost on a used lane makes the attribution incomplete.</p>
    <div className="flex flex-wrap items-center gap-2"><button type="button" className="term-btn" onClick={()=>void template()}>Create cost template</button><label>Import cost terms JSON <input aria-label="Import cost terms JSON" type="file" accept=".json,application/json" onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value="";if(file)void importFile(file);}} /></label><button type="button" className="term-btn disabled:opacity-40" disabled={busy} onClick={()=>void load()}>Load qualified benchmarks</button></div>
    {board&&<details><summary>Benchmark observations checked {board.checkedAt}</summary>{board.series.filter(s=>s.status==="available").length===0?<p>No qualified benchmark observations available.</p>:<ul>{board.series.filter(s=>s.status==="available").map(s=><li key={s.id}>{s.id}: {s.observations.at(-1)?.value} {s.displayUnit} · observation {s.observationDate} · ingested {s.ingestedAt} · {s.freshness}</li>)}</ul>}</details>}
    {text&&<label className="block">Funding cost terms JSON<textarea aria-label="Funding cost terms JSON" className="mt-1 h-52 w-full rounded border border-term-border bg-term-panel p-2 font-mono text-2xs" value={text} onChange={event=>edit(event.target.value)} spellCheck={false} /></label>}
    <p className="text-2xs">Enter a horizon, benchmark ID and each firm component in basis points with dated evidence. Set a component to zero only when your records say zero. The reference observation is not your firm's all-in quote; publication time is unavailable. Horizon costs use calendar days / 365.</p>
    <div className="flex flex-wrap gap-2"><button type="button" className="term-btn disabled:opacity-40" disabled={!text||busy} onClick={()=>void analyze()}>{busy?"Checking funding costs…":"Attribute funding cost"}</button><button type="button" className="term-btn disabled:opacity-40" disabled={!artifact||busy} onClick={download}>Export cost attribution JSON</button></div>
    {busy&&<p role="status">Refreshing qualified benchmarks and solving the current funding book…</p>}{error&&<p role="alert" className="text-term-down">{error} No substitute benchmark is used.</p>}
    {artifact&&<div data-testid="sxu-cost-report" className="space-y-2"><p className="font-semibold text-term-text">{artifact.result.status==="COMPLETE"?"Reconciled funding-cost components":artifact.result.status==="UNRECONCILED"?"Terms do not reconcile to the configured funding rate":"Cost attribution incomplete"}{artifact.result.contains_sim?" · contains SIM":""}</p><p>Benchmark checked {artifact.result.as_of} · {artifact.result.as_of_time_zone} · firm-term origin unverified · {artifact.result.horizon_days} calendar days</p><p className="break-all text-2xs">Plan {artifact.result.plan_hash} · attribution {artifact.result.attribution_hash}</p>
      {artifact.result.lane_details && <div className="overflow-x-auto"><table aria-label="Declared lane cost attribution" className="w-full text-left"><thead><tr><th>Source</th><th>Use</th><th>Nominal</th><th>Declared bps</th><th>Origin</th><th>Annual cost</th></tr></thead><tbody>{artifact.result.lane_details.map(row=><tr key={JSON.stringify([row.source_id,row.use_id])}><td>{row.source_id}</td><td>{row.use_id}</td><td>{number(row.nominal)}</td><td>{row.cost_bps??"Unreported"}</td><td>{row.provenance??"Unknown"}</td><td>{row.annual_exact??"Unreported"}</td></tr>)}</tbody></table></div>}
      {artifact.result.issues.length>0&&<ul>{artifact.result.issues.map(issue=><li key={issue}>{issue}</li>)}</ul>}
      {artifact.result.status==="COMPLETE"&&<><div className="overflow-x-auto"><table aria-label="Funding cost components" className="w-full min-w-[500px] text-left text-2xs"><thead><tr><th>Component</th><th>Annual {artifact.solve.currency}</th><th>Horizon {artifact.solve.currency}</th></tr></thead><tbody>{Object.entries(artifact.result.annual_exact).map(([key,value])=><tr key={key} className="border-t border-term-border"><td>{labels[key]}</td><td>{value}</td><td>{number(artifact.result.horizon![key as keyof NonNullable<typeof artifact.result.horizon>]!)}</td></tr>)}</tbody></table></div><details><summary>Reference and firm terms by source</summary><ul>{artifact.result.sources.map(source=><li key={source.source_id}>{source.source_id}: {source.benchmark_id} {source.benchmark_bps} bp · observation {source.observation_date} · ingested {source.ingested_at} · {source.provider} ({source.evidence_methods.join(", ")}) · firm origin {source.firm_origin}</li>)}</ul></details></>}
    </div>}
  </div></Panel></section>;
}
