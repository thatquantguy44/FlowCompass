import { useEffect, useMemo, useRef, useState } from "react";
import { Panel } from "@/components/ui/Panel";
import { parseUniqueJson, validateConfiguration, type SourcesUsesConfiguration } from "@/data/sourcesUses";
import { solveWorkspace } from "@/lib/sourcesUsesClient";
import { solveLaneWorkspace } from "@/lib/sourcesUsesLaneClient";
import { canonicalHash } from "@/lib/sourcesUsesContract";
import { selectPointInTime, type TemporalSnapshot } from "@/lib/sourcesUsesPointInTime";
import { timestampMicros } from "@/lib/sourcesUsesDates";
import { assertPointInTimeEvidencePacket, evaluatePointInTimeEvidence, type EvidenceField, type PointInTimeEvidencePacket } from "@/lib/sourcesUsesPointInTimeEvidence";
import { comparePointInTimeReplays } from "@/lib/sourcesUsesPointInTimeCompare";
import { diffPointInTimeInputs } from "@/lib/sourcesUsesPointInTimeInputChanges";

type BookSnapshot = TemporalSnapshot<SourcesUsesConfiguration>;
type Replay = {
  schema_version: "sxu-pit-replay/2";
  snapshot: BookSnapshot;
  decision_at: string;
  known_at: string;
  snapshot_hash: string;
  selection_hash: string;
  evidence_packet: PointInTimeEvidencePacket | null;
  evidence: Awaited<ReturnType<typeof evaluatePointInTimeEvidence>> | null;
  solve: Awaited<ReturnType<typeof solveWorkspace>> | Awaited<ReturnType<typeof solveLaneWorkspace>>;
};
function isRecord(value: unknown): value is Record<string, unknown> { return !!value && typeof value === "object" && !Array.isArray(value); }
function download(value: unknown, filename = "SXU_point_in_time_replay.json") {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
  const link = document.createElement("a"); link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url);
}
const signed = (value: string) => value.startsWith("-") || value === "0" ? value : `+${value}`;

export function WorkspacePointInTime({ allowSim }: { allowSim: boolean }) {
  const [history, setHistory] = useState<BookSnapshot[]>([]);
  const [evidencePacket, setEvidencePacket] = useState<PointInTimeEvidencePacket | null>(null);
  const [decisionAt, setDecisionAt] = useState(""), [knownAt, setKnownAt] = useState("");
  const [saved, setSaved] = useState<Replay | null>(null), [baseline, setBaseline] = useState<Replay | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null), revision = useRef(0);
  function invalidate() { revision.current++; active.current?.abort(); active.current = null; setSaved(null); setBusy(false); setError(""); }
  useEffect(() => { invalidate(); setBaseline(null); return () => { revision.current++; active.current?.abort(); }; }, [allowSim]);
  const cutoff = knownAt || decisionAt;
  const selection = useMemo(() => decisionAt && cutoff ? selectPointInTime(history, decisionAt, cutoff) : null, [history, decisionAt, cutoff]);
  const comparison = baseline && saved && timestampMicros(saved.known_at) > timestampMicros(saved.decision_at) ? comparePointInTimeReplays(baseline, saved) : null;
  const changedInputs = comparison && baseline && saved ? diffPointInTimeInputs(baseline.snapshot.payload, saved.snapshot.payload) : null;

  async function importFile(file: File) {
    invalidate(); const id = revision.current;
    setHistory([]);
    setEvidencePacket(null);
    setBaseline(null);
    try {
      if (file.size > 524288) throw new Error("Historical snapshot file exceeds 512 KiB.");
      const parsed = parseUniqueJson(await file.text());
      if (!isRecord(parsed) || parsed.schema_version !== "sxu-pit-import/1" || !Array.isArray(parsed.snapshots) || parsed.snapshots.length < 1 || parsed.snapshots.length > 100 || Object.keys(parsed).some(key => !["schema_version", "snapshots"].includes(key))) throw new Error("Expected sxu-pit-import/1 with 1–100 complete snapshots.");
      for (const row of parsed.snapshots) {
        if (!isRecord(row) || Object.keys(row).some(key => !["snapshot_id", "source", "effective_at", "captured_at", "expires_at", "payload"].includes(key)) || !Object.hasOwn(row, "payload")) throw new Error("Invalid historical snapshot envelope.");
        const issues = validateConfiguration(row.payload);
        if (issues.length) throw new Error(`Historical book: ${issues[0].path} · ${issues[0].message}`);
      }
      const snapshots = parsed.snapshots as BookSnapshot[];
      const check = selectPointInTime(snapshots, "9999-12-31T23:59:59Z", "9999-12-31T23:59:59Z");
      if (check.status === "INVALID") throw new Error(check.reason);
      if (id === revision.current) { setHistory(snapshots); setDecisionAt(""); setKnownAt(""); }
    } catch (cause) { if (id === revision.current) setError(cause instanceof Error ? cause.message : "Historical import failed."); }
  }

  async function importEvidenceFile(file: File) {
    invalidate(); const id = revision.current;
    setEvidencePacket(null);
    try {
      if (file.size > 524288) throw new Error("Historical evidence file exceeds 512 KiB.");
      const parsed = parseUniqueJson(await file.text());
      assertPointInTimeEvidencePacket(parsed);
      if (id === revision.current) setEvidencePacket(parsed);
    } catch (cause) { if (id === revision.current) setError(cause instanceof Error ? cause.message : "Historical evidence import failed."); }
  }

  async function downloadEvidenceDraft() {
    if (selection?.status !== "SELECTED") return;
    const id = revision.current, snapshot = selection.snapshot;
    try {
      const snapshot_hash = await canonicalHash(snapshot);
      if (id !== revision.current) return;
      const book = snapshot.payload;
      const refs: { field: EvidenceField; source_id: string | null; use_id: string | null }[] = [
        ...book.sources.flatMap(source => [{ field: "capacity" as const, source_id: source.id, use_id: null }, { field: "rate" as const, source_id: source.id, use_id: null }]),
        ...book.uses.map(use => ({ field: "obligation" as const, source_id: null, use_id: use.id })),
        ...book.compatibility.map(rule => ({ field: "compatibility" as const, source_id: rule.sourceId, use_id: rule.useId })),
      ];
      const revisions = refs.map((ref, index) => ({
        snapshot_id: `evidence-${index + 1}`, source: "", effective_at: "", captured_at: "", expires_at: null,
        ...ref, payload: null,
      }));
      download({ schema_version: "sxu-pit-evidence/1", snapshot_hash, revisions }, "SXU_point_in_time_evidence_draft.json");
    } catch (cause) { if (id === revision.current) setError(cause instanceof Error ? cause.message : "Evidence draft unavailable."); }
  }

  async function run() {
    if (!selection || selection.status !== "SELECTED") return;
    invalidate(); const id = revision.current, controller = new AbortController(); active.current = controller; setBusy(true);
    const snapshot = selection.snapshot;
    try {
      const snapshot_hash = await canonicalHash(snapshot);
      const evidence = evidencePacket ? await evaluatePointInTimeEvidence(snapshot, decisionAt, cutoff, evidencePacket) : null;
      const selection_hash = await canonicalHash({ schema_version: "sxu-pit-replay/2", decision_at: decisionAt, known_at: cutoff, snapshot_hash, evidence_packet_hash: evidence?.packet_hash ?? null });
      const solve = snapshot.payload.schemaVersion === 2
        ? await solveLaneWorkspace(snapshot.payload, controller.signal, allowSim)
        : await solveWorkspace(snapshot.payload, controller.signal, allowSim);
      if (id === revision.current && !controller.signal.aborted) setSaved({ schema_version: "sxu-pit-replay/2", snapshot, decision_at: decisionAt, known_at: cutoff, snapshot_hash, selection_hash, evidence_packet: evidencePacket, evidence, solve });
    } catch (cause) { if (id === revision.current && !controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Replay unavailable."); }
    finally { if (id === revision.current) { active.current = null; setBusy(false); } }
  }

  async function exportComparison() {
    if (!baseline || !saved || comparison?.status !== "COMPARABLE" || changedInputs === null) return;
    const id = revision.current;
    try {
      const artifact = { schema_version: "sxu-pit-comparison/1", baseline, restated: saved, comparison, changed_inputs: changedInputs };
      const comparison_hash = await canonicalHash(artifact);
      if (id === revision.current) download({ ...artifact, comparison_hash }, "SXU_point_in_time_comparison.json");
    } catch (cause) { if (id === revision.current) setError(cause instanceof Error ? cause.message : "Comparison export unavailable."); }
  }

  return <section aria-label="Point-in-time replay"><Panel title="Point-in-time replay" code="PIT" resizable={false}><div className="space-y-3 p-3 text-xs text-term-text-dim">
    <p>Import complete historical funding books. Decision time selects when the book applied; knowledge cutoff selects what had been recorded. These timestamps and origin are supplied claims, not authenticated history. This replay does not add current rates or missing evidence.</p>
    <label className="block">Import historical snapshots <input aria-label="Import historical snapshots" type="file" accept=".json,application/json" onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void importFile(file); }} /></label>
    <p className="text-2xs">Import JSON: <code className="break-all">{'{"schema_version":"sxu-pit-import/1","snapshots":[{"snapshot_id":"…","source":"…","effective_at":"…","captured_at":"…","expires_at":null,"payload":{...configuration}}]}'}</code>. Exported SXU configurations can be used as each payload. Maximum 100 snapshots / 512 KiB.</p>
    <label className="block">Import historical evidence <input aria-label="Import historical evidence" type="file" accept=".json,application/json" onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void importEvidenceFile(file); }} /></label>
    <p className="text-2xs">Evidence packet <code>sxu-pit-evidence/1</code> binds the selected snapshot hash. Each capacity, rate, obligation and compatibility revision supplies a source, effective/captured/expiry clocks, IDs and a dated evidence claim. Its timestamps remain user claims.</p>
    <button type="button" className="term-btn disabled:opacity-40" disabled={selection?.status !== "SELECTED"} onClick={() => void downloadEvidenceDraft()}>Download evidence draft</button>
    <p className="text-2xs">The draft lists required fields for the selected book. Fill each revision’s source and effective/captured times, then replace null with a dated evidence claim. Blank clocks are deliberately rejected on import.</p>
    <div className="flex flex-wrap gap-3"><label>Decision time <input aria-label="Decision time" className="ml-1 w-56 border border-term-border bg-term-panel p-1 font-mono" placeholder="YYYY-MM-DDTHH:mm:ssZ" value={decisionAt} onChange={event => { invalidate(); setBaseline(null); setDecisionAt(event.target.value); }} /></label><label>Knowledge cutoff <input aria-label="Knowledge cutoff" className="ml-1 w-56 border border-term-border bg-term-panel p-1 font-mono" placeholder="Same as decision time" value={knownAt} onChange={event => { invalidate(); setKnownAt(event.target.value); }} /></label></div>
    {history.length > 0 && <p>{history.length} imported complete snapshot{history.length === 1 ? "" : "s"}. {knownAt ? "RESTATED when cutoff exceeds decision time." : "As known then (cutoff defaults to decision time)."} {evidencePacket ? `${evidencePacket.revisions.length} evidence revisions imported.` : "Historical evidence unavailable."}</p>}
    {selection?.status === "SELECTED" && <p role="status">{selection.snapshot.snapshot_id} selected · source claim: {selection.snapshot.source}{selection.excluded_later.length ? ` · ${selection.excluded_later.join(", ")} excluded after cutoff` : ""}</p>}
    {selection?.status === "GAP" && <p role="status">No complete snapshot is available at both selected times.{selection.excluded_later.length ? ` Later revisions: ${selection.excluded_later.join(", ")}.` : ""}</p>}
    {selection?.status === "CONFLICT" && <p role="alert">Conflicting snapshot clocks: {selection.snapshot_ids.join(", ")}. Resolve the import before replay.</p>}
    {selection?.status === "INVALID" && <p role="alert">{selection.reason}</p>}
    <button type="button" className="term-btn disabled:opacity-40" disabled={busy || selection?.status !== "SELECTED"} onClick={() => void run()}>{busy ? "Verifying replay…" : "Run verified replay"}</button>
    {baseline && <p role="status">{baseline.snapshot.snapshot_id} pinned as as-known baseline at {baseline.known_at}. Choose a later knowledge cutoff and run a restatement. <button type="button" className="term-btn" onClick={() => { invalidate(); setBaseline(null); }}>Clear baseline</button></p>}
    {error && <p role="alert" className="text-term-down">{error} No historical result is shown.</p>}
    {saved && <div data-testid="sxu-pit-result" className="space-y-2"><p className="font-semibold text-term-text">{saved.solve.result.verified ? "Verified LP allocation" : saved.solve.result.status === "infeasible" ? "Infeasible historical book" : "No verified allocation"} · USER-SUPPLIED HISTORY · {saved.solve.result.source_mode}{timestampMicros(saved.known_at) > timestampMicros(saved.decision_at) ? " · RESTATED" : ""}</p><p>Snapshot {saved.snapshot.snapshot_id} · decision {saved.decision_at} · known {saved.known_at} · {saved.solve.result.model_version}</p><p>Coverage {saved.solve.result.totals?.coverage ?? "Unavailable"} / {saved.solve.result.totals?.demand ?? "Unavailable"} · annual objective {saved.solve.result.totals?.objective_annual ?? "Unavailable"} {saved.solve.result.currency}</p>
      <p>{saved.evidence === null ? "Historical evidence unavailable." : saved.evidence.status === "SNAPSHOT_MISMATCH" ? "Historical evidence belongs to a different snapshot." : saved.evidence.status === "ALL_REPORTED_ORIGIN_UNVERIFIED" ? "Covered evidence reported; origin unverified." : "Historical evidence incomplete or conflicting."} Capacity, rate, obligation and compatibility claims are covered; other book fields are not independently evidenced.</p>
      {saved.evidence && saved.evidence.status !== "SNAPSHOT_MISMATCH" && <div className="overflow-x-auto"><table aria-label="Historical evidence selection" className="w-full min-w-[520px] text-left text-2xs"><thead><tr><th>Field</th><th>Source</th><th>Use</th><th>Revision</th><th>Status</th><th>Later revisions</th></tr></thead><tbody>{saved.evidence.rows.map(row => <tr key={JSON.stringify([row.field, row.source_id, row.use_id])} className="border-t border-term-border"><td>{row.field}</td><td>{row.source_id ?? "—"}</td><td>{row.use_id ?? "—"}</td><td>{row.revision_id ?? "—"}</td><td>{row.status}</td><td>{row.excluded_later.join(", ") || "—"}</td></tr>)}</tbody></table></div>}
      {saved.solve.result.verified && <div className="overflow-x-auto"><table aria-label="Historical verified funding flows" className="w-full min-w-[420px] text-left text-2xs"><thead><tr><th>Source</th><th>Use</th><th>Nominal draw</th><th>Eligible coverage</th></tr></thead><tbody>{saved.solve.result.flows.map(flow => <tr key={JSON.stringify([flow.source_id, flow.use_id])} className="border-t border-term-border"><td>{flow.source_id}</td><td>{flow.use_id}</td><td>{flow.nominal}</td><td>{flow.coverage}</td></tr>)}</tbody></table></div>}
      {saved.solve.result.diagnostic && <p role="alert">Hard-use gap {saved.solve.result.diagnostic.minimum_hard_gap} {saved.solve.result.currency}; no allocation is shown.</p>}
      <p className="break-all text-2xs">Snapshot hash {saved.snapshot_hash} · selection hash {saved.selection_hash} · request {saved.solve.result.request_hash}</p><div className="flex flex-wrap gap-2"><button type="button" className="term-btn" onClick={() => download(saved)}>Export replay JSON</button>{saved.solve.result.verified && saved.solve.result.status === "optimal" && timestampMicros(saved.known_at) === timestampMicros(saved.decision_at) && <button type="button" className="term-btn" onClick={() => { setBaseline(saved); invalidate(); }}>Pin as-known baseline</button>}</div><p>Model output for review only. No historical evidence or provider origin is authenticated; no funding action is executed.</p></div>}
    {comparison?.status === "UNAVAILABLE" && <p role="status">Historical comparison unavailable: {comparison.reason}</p>}
    {comparison?.status === "COMPARABLE" && baseline && saved && <div data-testid="sxu-pit-comparison" className="space-y-2 border-t border-term-border pt-3"><p className="font-semibold text-term-text">Modeled restatement change · {baseline.snapshot.snapshot_id} → {saved.snapshot.snapshot_id}</p><p>Decision {comparison.decision_at} · as known {comparison.baseline_known_at} · restated cutoff {comparison.restated_known_at} · {comparison.currency} · native currency amounts / annual model objective</p>
      <div className="overflow-x-auto"><table aria-label="Historical total changes" className="w-full min-w-[480px] text-left text-2xs"><thead><tr><th>Metric</th><th>As known</th><th>Restated</th><th>Modeled change</th></tr></thead><tbody>{(["coverage", "demand", "shortfall", "objective_annual"] as const).map(key => <tr key={key} className="border-t border-term-border"><td>{key.replaceAll("_", " ")}</td><td>{comparison.totals[key].baseline}</td><td>{comparison.totals[key].restated}</td><td>{signed(comparison.totals[key].change)}</td></tr>)}</tbody></table></div>
      <div className="overflow-x-auto"><table aria-label="Historical funding flow changes" className="w-full min-w-[560px] text-left text-2xs"><thead><tr><th>Source</th><th>Use</th><th>As-known draw</th><th>Restated draw</th><th>Draw change</th><th>Coverage change</th></tr></thead><tbody>{comparison.flows.map(row => <tr key={JSON.stringify([row.source_id, row.use_id])} className="border-t border-term-border"><td>{row.source_id}</td><td>{row.use_id}</td><td>{row.baseline_nominal}</td><td>{row.restated_nominal}</td><td>{signed(row.change_nominal)}</td><td>{signed(row.change_coverage)}</td></tr>)}</tbody></table></div>
      <p>Source modes: as known {baseline.solve.result.source_mode}; restated {saved.solve.result.source_mode}. Evidence: as known {baseline.evidence?.status ?? "UNAVAILABLE"}; restated {saved.evidence?.status ?? "UNAVAILABLE"}. Origin and capture clocks are user claims. Changes are modeled, not realized P&amp;L or savings.</p>
      <button type="button" className="term-btn" onClick={() => void exportComparison()}>Export comparison JSON</button>
    </div>}
    {changedInputs && baseline && saved && <div data-testid="sxu-pit-input-changes" className="space-y-2 border-t border-term-border pt-3"><p className="font-semibold text-term-text">Changed inputs · {baseline.snapshot.snapshot_id} → {saved.snapshot.snapshot_id}</p>
      {changedInputs.length === 0 ? <p>No tracked input changes between these books.</p> : <div className="overflow-x-auto"><table aria-label="Historical input changes" className="w-full min-w-[520px] text-left text-2xs"><thead><tr><th>Kind</th><th>Source</th><th>Use</th><th>Field</th><th>As known</th><th>Restated</th></tr></thead><tbody>{changedInputs.map(row => <tr key={JSON.stringify([row.kind, row.source_id, row.use_id, row.field])} className="border-t border-term-border"><td>{row.kind.replaceAll("_", " ")}</td><td>{row.source_id ?? "—"}</td><td>{row.use_id ?? "—"}</td><td>{row.field.replaceAll("_", " ")}</td><td>{row.as_known === null ? "Absent" : row.as_known}</td><td>{row.restated === null ? "Absent" : row.restated}</td></tr>)}</tbody></table></div>}
      <p>Selected capacity, rate, haircut, obligation, policy, eligibility and lane-cost fields only. Other book fields may differ. These changes describe inputs; they do not establish why the allocation changed.</p>
    </div>}
  </div></Panel></section>;
}
