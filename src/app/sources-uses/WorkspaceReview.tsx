import { useEffect, useRef, useState } from "react";
import { Panel } from "@/components/ui/Panel";
import type { analyzeLaneWorkspace } from "@/lib/sourcesUsesLaneClient";
import type { analyzeWorkspace } from "@/lib/sourcesUsesAnalysisClient";
import { appendReview, type ReviewDisposition, type ReviewRecord } from "@/lib/sourcesUsesReview";
import { savePostgresReview } from "@/lib/sourcesUsesReviewClient";
import type { AuthenticatedReview } from "@/lib/server/sxuReviewCore";

type Artifact=Awaited<ReturnType<typeof analyzeWorkspace>>|Awaited<ReturnType<typeof analyzeLaneWorkspace>>;
export function WorkspaceReview({artifact,allowSim}:{artifact:Artifact|null;allowSim:boolean}) {
  const [reviewer,setReviewer]=useState(""),[disposition,setDisposition]=useState<ReviewDisposition>("NEEDS_CHANGES"),[reason,setReason]=useState(""),[saved,setSaved]=useState<{artifact:Artifact;review:ReviewRecord}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null);
  const generation=useRef(0),mounted=useRef(true),latest=useRef({artifact,allowSim});latest.current={artifact,allowSim};
  useEffect(()=>{generation.current++;setSaved(null);setError(null);setBusy(false);},[artifact,allowSim]);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;generation.current++;};},[]);
  function changed(fn:()=>void){generation.current++;setSaved(null);setError(null);setBusy(false);fn();}
  async function save(){
    if(!artifact)return;const id=++generation.current;setSaved(null);setError(null);setBusy(true);
    try{
      if(!navigator.locks)throw new Error("This browser cannot safely coordinate local review history. Exporting a review is unavailable here.");
      if(!allowSim&&artifact.result.analysis.contains_sim)throw new Error("This comparison contains SIM evidence.");
      const withLock=<T,>(fn:()=>Promise<T>)=>navigator.locks.request("flowcompass.sxu.local-reviews",fn);
      const isCurrent=()=>mounted.current&&generation.current===id&&latest.current.artifact===artifact&&latest.current.allowSim===allowSim;
      const review=await appendReview(artifact,{reviewer,disposition,reason},new Date(),localStorage,withLock,isCurrent);
      if(isCurrent()){setSaved({artifact,review});window.dispatchEvent(new Event("sxu-local-review-updated"));}
    }catch(cause){if(mounted.current&&generation.current===id)setError(cause instanceof Error?cause.message:"Local review could not be saved.");}
    finally{if(mounted.current&&generation.current===id)setBusy(false);}
  }
  function download(){if(!saved||saved.artifact!==artifact)return;const url=URL.createObjectURL(new Blob([JSON.stringify({review:saved.review,analysis:saved.artifact},null,2)],{type:"application/json"}));const link=document.createElement("a");link.href=url;link.download="SXU_plan_review.json";link.click();URL.revokeObjectURL(url);}
  const comparable=artifact?.result.analysis.comparison.status==="COMPARABLE";
  return <><section aria-label="Review current and proposed plan"><Panel title="Review current and proposed plan" code="REVIEW" resizable={false}><div className="space-y-3 p-3 text-xs text-term-text-dim">
    <p>Record a declared reviewer, disposition and reason against a verified comparison. Records stay in this browser and appear in OPT. Names and browser-clock timestamps are not authenticated; browser storage can be changed or cleared. This is not an operational audit record or execution approval.</p>
    {!comparable&&<p>Analyze a verified book with a comparable current-plan baseline before recording a review.</p>}
    <div className="grid gap-2 sm:grid-cols-2"><label>Reviewer name (declared)<input aria-label="Reviewer name (declared)" value={reviewer} maxLength={128} onChange={event=>{const value=event.target.value;changed(()=>setReviewer(value));}} className="mt-1 block w-full border border-term-border bg-term-panel p-1" /></label><label>Review disposition<select aria-label="Review disposition" value={disposition} onChange={event=>{const value=event.target.value as ReviewDisposition;changed(()=>setDisposition(value));}} className="mt-1 block w-full border border-term-border bg-term-panel p-1"><option value="NEEDS_CHANGES">Needs changes</option><option value="REJECT">Reject</option><option value="APPROVE">Approve (declared)</option></select></label></div>
    <label className="block">Review reason<textarea aria-label="Review reason" value={reason} maxLength={2000} onChange={event=>{const value=event.target.value;changed(()=>setReason(value));}} className="mt-1 h-20 w-full border border-term-border bg-term-panel p-1" /></label>
    <div className="flex flex-wrap gap-2"><button type="button" className="term-btn disabled:opacity-40" disabled={!comparable||busy} onClick={()=>void save()}>{busy?"Saving local review…":"Save local review"}</button><button type="button" className="term-btn disabled:opacity-40" disabled={!saved||saved.artifact!==artifact||busy} onClick={download}>Export review packet</button><a href="/optimization" className="term-btn">View local history in OPT</a></div>
    {error&&<p role="alert" className="text-term-down">{error}</p>}{saved&&saved.artifact===artifact&&<div className="space-y-1" data-testid="sxu-review-saved"><p>Saved in this browser · {saved.review.disposition} · reviewer {saved.review.reviewer_claim} (unverified)</p><p className="break-all text-2xs">Review {saved.review.record_hash} · plan {saved.review.proposed_plan_hash}</p></div>}
  </div></Panel></section><PostgresReviewForm artifact={artifact} /></>;
}


function PostgresReviewForm({artifact}:{artifact:Artifact|null}) {
  const [user,setUser]=useState(""),[password,setPassword]=useState(""),[reason,setReason]=useState(""),[disposition,setDisposition]=useState<ReviewDisposition>("NEEDS_CHANGES"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[saved,setSaved]=useState<AuthenticatedReview|null>(null);
  const key=useRef<string|null>(null),generation=useRef(0),active=useRef<AbortController|null>(null),latest=useRef(artifact);latest.current=artifact;
  useEffect(()=>{generation.current++;active.current?.abort();active.current=null;key.current=null;setSaved(null);setError("");setBusy(false);setPassword("");return()=>{generation.current++;active.current?.abort();};},[artifact]);
  function changed(fn:()=>void){key.current=null;setSaved(null);setError("");fn();}
  async function save(){
    if(!artifact)return;const id=++generation.current,controller=new AbortController();active.current=controller;setBusy(true);setError("");setSaved(null);const requestKey=key.current??crypto.randomUUID();key.current=requestKey;
    try{const result=await savePostgresReview({user,password},artifact,{disposition,reason},requestKey,controller.signal);if(id===generation.current&&latest.current===artifact){setSaved(result.record);key.current=null;}}
    catch(cause){if(!controller.signal.aborted&&id===generation.current)setError(cause instanceof Error?cause.message:"Review not saved.");}
    finally{if(id===generation.current){active.current=null;setBusy(false);setPassword("");}}
  }
  const comparable=artifact?.result.analysis.comparison.status==="COMPARABLE";
  return <section aria-label="Authenticated local PostgreSQL review"><Panel title="Authenticated local PostgreSQL review" code="PG" resizable={false}><div className="space-y-3 p-3 text-xs text-term-text-dim">
    <p>Optional local database history. Sign in with your own PostgreSQL reviewer login; the database supplies the reviewer identity and record time. Your password is sent only to the local terminal and is not saved by this form. The server freshly re-solves the submitted book. Source evidence remains unauthenticated.</p>
    <p>This local-only feature requires an explicitly configured review database and SCRAM reviewer permissions. Records are shared with authorized local reviewers; a database administrator can alter storage. A submitted review remains bound to the submitted plan even if you navigate away.</p>
    {!comparable&&<p>A verified comparable current-plan baseline is required.</p>}
    <div className="grid gap-2 sm:grid-cols-2"><label>PostgreSQL reviewer login<input aria-label="PostgreSQL reviewer login" autoComplete="username" disabled={busy} value={user} onChange={event=>{const v=event.target.value;changed(()=>setUser(v));}} className="mt-1 block w-full border border-term-border bg-term-panel p-1" /></label><label>PostgreSQL reviewer password<input aria-label="PostgreSQL reviewer password" type="password" autoComplete="off" disabled={busy} value={password} onChange={event=>setPassword(event.target.value)} className="mt-1 block w-full border border-term-border bg-term-panel p-1" /></label></div>
    <div className="grid gap-2 sm:grid-cols-2"><label>Authenticated review disposition<select aria-label="Authenticated review disposition" disabled={busy} value={disposition} onChange={event=>{const v=event.target.value as ReviewDisposition;changed(()=>setDisposition(v));}} className="mt-1 block w-full border border-term-border bg-term-panel p-1"><option value="NEEDS_CHANGES">Needs changes</option><option value="REJECT">Reject</option><option value="APPROVE">Approve</option></select></label><label>Authenticated review reason<input aria-label="Authenticated review reason" maxLength={2000} disabled={busy} value={reason} onChange={event=>{const v=event.target.value;changed(()=>setReason(v));}} className="mt-1 block w-full border border-term-border bg-term-panel p-1" /></label></div>
    <button type="button" className="term-btn disabled:opacity-40" disabled={!comparable||!user.trim()||!password||!reason.trim()||busy} onClick={()=>void save()}>{busy?"Verifying and saving…":"Save authenticated review"}</button>
    {error&&<p role="alert" className="text-term-down">{error}</p>}{saved&&<p data-testid="sxu-postgres-review-saved">Saved for PostgreSQL reviewer {saved.reviewer_id} at {saved.recorded_at} · {saved.disposition} · review {saved.record_hash}</p>}
  </div></Panel></section>;
}
