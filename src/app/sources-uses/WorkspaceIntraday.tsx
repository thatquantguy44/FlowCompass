import { useEffect, useRef, useState } from "react";
import { Panel } from "@/components/ui/Panel";
import { parseUniqueJson, type SourcesUsesConfiguration } from "@/data/sourcesUses";
import { laneWorkspaceRequest, solveLaneWorkspace } from "@/lib/sourcesUsesLaneClient";
import { laneRequestHash } from "@/lib/sourcesUsesLaneCost";
import { solveWorkspace, workspaceRequest } from "@/lib/sourcesUsesClient";
import { solveRequestHash } from "@/lib/sourcesUsesContract";
import { evaluateIntraday, type IntradayInput } from "@/lib/sourcesUsesIntraday";
import { createIntradaySettlementTiming, createMarginDemoTiming, createPaymentDayDemoTiming, DEMO_EVIDENCE_VERSION, matchingDemoEvidenceVariant, type DemoEvidenceKind } from "@/lib/sourcesUsesDemoEvidence";

type Artifact = { request: Awaited<ReturnType<typeof workspaceRequest>> | Awaited<ReturnType<typeof laneWorkspaceRequest>>; solve: Awaited<ReturnType<typeof solveWorkspace>>["result"] | Awaited<ReturnType<typeof solveLaneWorkspace>>["result"]; timing: IntradayInput; result: Awaited<ReturnType<typeof evaluateIntraday>> };
const evidence = () => ({ origin: null, captured_at: null, expires_at: null, provenance: "user_input" as const, reconciliation: "MISSING" as const });
const number = (value: number) => value.toLocaleString(undefined, { maximumFractionDigits: 6 });

export function WorkspaceIntraday({ configuration, allowSim }: { configuration: SourcesUsesConfiguration; allowSim: boolean }) {
  const [text, setText] = useState(""), [saved, setSaved] = useState<{configuration: SourcesUsesConfiguration; allowSim: boolean; text: string; artifact: Artifact} | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const [timingDemo, setTimingDemo] = useState<"margin-call" | "payment-day-triage" | "intraday-settlement" | null>(null);
  const active = useRef<AbortController | null>(null), generation = useRef(0), latest = useRef({configuration, allowSim, text});
  latest.current = {configuration, allowSim, text};
  useEffect(() => { generation.current++; active.current?.abort(); active.current = null; setText(""); setSaved(null); setError(null); setBusy(false); return () => active.current?.abort(); }, [configuration, allowSim]);
  useEffect(() => {
    let current = true;
    setTimingDemo(null);
    if (allowSim) void Promise.all([
      matchingDemoEvidenceVariant(configuration, "margin-call"),
      matchingDemoEvidenceVariant(configuration, "payment-day-triage"),
      matchingDemoEvidenceVariant(configuration, "intraday-settlement"),
    ]).then(([margin, paymentDay, intraday]) => {
      if (current) setTimingDemo(intraday !== null ? "intraday-settlement" : margin !== null ? "margin-call" : paymentDay !== null ? "payment-day-triage" : null);
    });
    return () => { current = false; };
  }, [configuration, allowSim]);
  function edit(value: string) { generation.current++; active.current?.abort(); active.current = null; setText(value); setSaved(null); setError(null); setBusy(false); }
  async function template() {
    const id = ++generation.current; active.current?.abort(); active.current = null; setSaved(null); setError(null); setBusy(false);
    try {
      const request = await (configuration.schemaVersion === 2 ? laneWorkspaceRequest : workspaceRequest)(configuration, allowSim);
      const requestHash = request.api_schema_version === "2.0.0" ? await laneRequestHash(request) : await solveRequestHash(request);
      const timing: IntradayInput = { schema_version: request.api_schema_version === "2.0.0" ? "sxu-intraday/2" : "sxu-intraday/1", configuration_hash: request.configuration_hash, request_hash: requestHash, as_of: "", sources: request.configuration.sources.map(s => ({ source_id: s.id, instruction_at: null, available_at: null, cutoff_at: null, time_to_cash_minutes: null, calendar: "UNKNOWN", evidence: evidence() })), uses: request.configuration.uses.map(u => ({ use_id: u.id, deadline_at: null, evidence: evidence() })) };
      if (id === generation.current && latest.current.configuration === configuration && latest.current.allowSim === allowSim) edit(JSON.stringify(timing, null, 2));
    } catch (cause) { if (id === generation.current) setError(cause instanceof Error ? cause.message : "Template unavailable."); }
  }
  async function loadFictionalTiming(kind: DemoEvidenceKind) {
    const id = ++generation.current; active.current?.abort(); active.current = null; setSaved(null); setError(null); setBusy(false);
    try {
      if (!allowSim) throw new Error("Turn SIM on before loading fictional timing.");
      const timing = timingDemo === "intraday-settlement"
        ? await createIntradaySettlementTiming(configuration, kind)
        : timingDemo === "payment-day-triage"
        ? await createPaymentDayDemoTiming(configuration, kind)
        : await createMarginDemoTiming(configuration, kind);
      if (id === generation.current && latest.current.configuration === configuration && latest.current.allowSim === allowSim) edit(JSON.stringify(timing, null, 2));
    } catch (cause) { if (id === generation.current) setError(cause instanceof Error ? cause.message : "Fictional timing unavailable."); }
  }
  async function importFile(file: File) {
    const id = ++generation.current; active.current?.abort(); active.current = null; setSaved(null); setError(null); setBusy(false);
    try { if (file.size > 524288) throw new Error("Timing file exceeds 512 KiB."); const value = await file.text(); if (id === generation.current && latest.current.configuration === configuration && latest.current.allowSim === allowSim) edit(value); }
    catch (cause) { if (id === generation.current) setError(cause instanceof Error ? cause.message : "Timing import failed."); }
  }
  async function analyze() {
    active.current?.abort(); const controller = new AbortController(); active.current = controller; setSaved(null); setError(null); setBusy(true);
    try {
      if (new Blob([text]).size > 524288) throw new Error("Timing file exceeds 512 KiB.");
      const timing = parseUniqueJson(text) as IntradayInput;
      const solved = await (configuration.schemaVersion === 2 ? solveLaneWorkspace : solveWorkspace)(configuration, controller.signal, allowSim);
      const result = await evaluateIntraday(solved.request, solved.result, timing);
      if (!allowSim && result.contains_sim) throw new Error("This timing evidence contains SIM records. Turn SIM on to analyze it.");
      if (!controller.signal.aborted && latest.current.configuration === configuration && latest.current.allowSim === allowSim && latest.current.text === text) setSaved({configuration, allowSim, text, artifact: {request: solved.request, solve: solved.result, timing, result}});
    } catch (cause) { if (!controller.signal.aborted && latest.current.configuration === configuration && latest.current.text === text && latest.current.allowSim === allowSim) setError(cause instanceof Error ? cause.message : "Timing analysis failed."); }
    finally { if (active.current === controller) { active.current = null; setBusy(false); } }
  }
  const artifact = saved?.configuration === configuration && saved.allowSim === allowSim && saved.text === text ? saved.artifact : null;
  function download() {
    if (!artifact) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(artifact, null, 2)], {type:"application/json"}));
    const link = document.createElement("a"); link.href = url; link.download = "SXU_intraday_handoff.json"; link.click(); URL.revokeObjectURL(url);
  }
  const timingLabel = timingDemo === "intraday-settlement" ? "intraday settlement" : timingDemo === "payment-day-triage" ? "payment-day triage" : "margin";
  const timingDescription = timingDemo === "intraday-settlement"
    ? "Base funding arrives before deadlines; stress line funding arrives after noon despite complete amount coverage. The hard-gap book cannot produce a timing report."
    : timingDemo === "payment-day-triage"
    ? "The complete case deliberately has late facility availability. It can show a hard margin timing shortfall and any unserved soft payment uses despite a verified amount allocation."
    : "The complete case deliberately has a late facility; it can show a timing gap despite modeled amount coverage.";
  return <section aria-label="Intraday funding timeline"><Panel title="Intraday funding timeline" code="TIME" resizable={false}><div className="space-y-3 p-3 text-xs text-term-text-dim">
    <p>Attach declared availability, time-to-cash, cutoff, calendar status and obligation deadlines to a freshly verified allocation. Lane-cost books use their checked v2 plan and preserve its identity. Each allocation remains assigned to its use. Missing timing or evidence prevents a coverage claim; source origin is not authenticated.</p>
    <div className="flex flex-wrap items-center gap-2"><button type="button" className="term-btn" onClick={() => void template()}>Create timing template</button>{allowSim && timingDemo && <><button type="button" className="term-btn" onClick={() => void loadFictionalTiming("complete")}>Load fictional {timingLabel} timing</button><button type="button" className="term-btn" onClick={() => void loadFictionalTiming("missing")}>Load incomplete fictional {timingLabel} timing</button><button type="button" className="term-btn" onClick={() => void loadFictionalTiming("stale")}>Load mismatched fictional {timingLabel} timing</button></>}<label>Import timing JSON <input aria-label="Import timing JSON" type="file" accept=".json,application/json" onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void importFile(file); }} /></label></div>
    {allowSim && timingDemo && <p className="text-2xs">{DEMO_EVIDENCE_VERSION} · Opt-in fictional source availability and obligation deadlines, bound to this unchanged demo book. Amounts and timing gaps for this book are USD millions. {timingDescription} These are SIM claims, not settlement records.</p>}
    {text && <label className="block">Intraday timing JSON<textarea aria-label="Intraday timing JSON" className="mt-1 h-52 w-full rounded border border-term-border bg-term-panel p-2 font-mono text-2xs" value={text} onChange={event => edit(event.target.value)} spellCheck={false} /></label>}
    {configuration.schemaVersion === 2 && <p className="text-2xs">An unreported lane cost remains unreported and is modeled as zero incremental cost in the solve. Timing does not establish that funding is available.</p>}
    <p className="text-2xs">Enter offset timestamps and your calendar decision. Same-instant funding is available before deadlines. No opening cash, inferred transfers, business calendar, or lender forecast is assumed. This is a static LIQ handoff, not settlement evidence.</p>
    <div className="flex flex-wrap gap-2"><button type="button" className="term-btn disabled:opacity-40" disabled={!text || busy} onClick={() => void analyze()}>{busy ? "Checking timing…" : "Analyze intraday timing"}</button><button type="button" className="term-btn disabled:opacity-40" disabled={!artifact || busy} onClick={download}>Export intraday JSON</button></div>
    {busy && <p role="status">Re-solving the book and checking the supplied timing…</p>}{error && <p role="alert" className="text-term-down">{error}</p>}
    {artifact && <div data-testid="sxu-intraday-report" className="space-y-2"><p className="font-semibold text-term-text">{artifact.result.status === "INCOMPLETE" ? "Timing evidence incomplete; coverage unavailable" : artifact.result.timely_coverage ? "Supplied allocation covers timed obligations" : "Timing shortfall in supplied allocation"}{artifact.result.contains_sim ? " · contains SIM" : ""}</p><p>As-of {artifact.timing.as_of} · origin unverified</p><p className="break-all text-2xs">Plan {artifact.result.plan_hash} · timing {artifact.result.timing_hash}</p>
      {artifact.result.issues.length > 0 && <ul>{artifact.result.issues.map(issue => <li key={issue}>{issue}</li>)}</ul>}
      {artifact.result.blocked_sources.length > 0 && <p>Sources unavailable under the supplied cutoff/calendar: {artifact.result.blocked_sources.join(", ")}</p>}
      {artifact.result.deadlines.length > 0 && <div className="overflow-x-auto"><p>Deadline gaps split late, blocked and unallocated coverage. Amounts retain the input book’s units; a missed deadline is not a settlement outcome.</p><table aria-label="Coverage by payment deadline" className="w-full min-w-[850px] text-left text-2xs"><thead><tr><th>Use</th><th>Deadline (UTC)</th><th>Demand</th><th>Timely</th><th>Late</th><th>Blocked</th><th>Unallocated</th><th>Deadline gap</th><th>Result</th></tr></thead><tbody>{artifact.result.deadlines.map(row => <tr key={row.use_id} className="border-t border-term-border"><td>{row.use_id}</td><td>{row.deadline_at}</td><td>{number(row.demand)}</td><td>{number(row.timely)}</td><td>{number(row.late)}</td><td>{number(row.blocked)}</td><td>{number(row.unallocated)}</td><td>{number(row.deadline_gap)}</td><td>{row.missed ? "Deadline missed" : "Covered on time"}</td></tr>)}</tbody></table></div>}
      {artifact.result.groups.map(group => <div key={group.legal_entity}><p>{group.legal_entity} · {group.currency} · maximum uncovered {number(group.maximum_deficit)}</p><div className="overflow-x-auto"><table aria-label="Intraday funding events" className="w-full min-w-[650px] text-left text-2xs"><thead><tr><th>Instant (UTC)</th><th>Allocated incoming</th><th>Demand</th><th>Net balance</th><th>Modeled gap by use</th></tr></thead><tbody>{group.events.map(row => <tr key={row.at} className="border-t border-term-border"><td>{row.at}</td><td>{number(row.incoming)}</td><td>{number(row.demand)}</td><td>{number(row.balance)}</td><td>{number(row.uncovered)}</td></tr>)}</tbody></table></div></div>)}
    </div>}
  </div></Panel></section>;
}
