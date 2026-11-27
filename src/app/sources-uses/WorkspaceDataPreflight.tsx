import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { evidenceStatus, type AnalysisContext, type SourceEvidence } from "@/lib/sourcesUsesAnalysis";
import { preflightProductionShape, type DataPreflightLineage, type DataPreflightResult } from "@/lib/sourcesUsesDataPreflight";
import { timestampMicros } from "@/lib/sourcesUsesDates";

const MAX_IMPORT_BYTES = 512 * 1024;

type CheckedImport = { configuration: SourcesUsesConfiguration; context: AnalysisContext; containsSim: boolean; lineage: DataPreflightLineage; sourceMapPacketText: string };
type EvidencePreview = { id: string; field: string; evidence: SourceEvidence | null };

function evidencePreview(context: AnalysisContext): EvidencePreview[] {
  return [
    ...context.sources.flatMap(row => [
      { id: row.source_id, field: "Source capacity", evidence: row.capacity },
      { id: row.source_id, field: "Source rate", evidence: row.rate },
    ]),
    ...context.uses.map(row => ({ id: row.use_id, field: "Use obligation", evidence: row.obligation })),
    ...context.compatibility.map(row => ({ id: `${row.source_id} → ${row.use_id}`, field: "Eligibility", evidence: row.evidence })),
  ];
}

function downloadJson(filename: string, value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function WorkspaceDataPreflight({ open, onClose, onLoad, allowSim }: {
  open: boolean;
  onClose: () => void;
  onLoad: (checked: CheckedImport) => void;
  allowSim: boolean;
}) {
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<DataPreflightResult | null>(null);
  const [sourceMapPacketText, setSourceMapPacketText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      generation.current++;
      setFileName("");
      setResult(null);
      setSourceMapPacketText("");
      setError("");
      setBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
    return () => { generation.current++; };
  }, [open]);

  async function inspectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    const id = ++generation.current;
    setFileName(file.name);
    setResult(null);
    setSourceMapPacketText("");
    setError("");
    setBusy(true);
    try {
      if (file.size > MAX_IMPORT_BYTES) throw new Error("The source mapping file exceeds 512 KiB.");
      const text = await file.text();
      if (id !== generation.current) return;
      const checked = await preflightProductionShape(text);
      if (id === generation.current) {
        setResult(checked);
        if (checked.valid) setSourceMapPacketText(text);
      }
    } catch (cause) {
      if (id === generation.current) setError(cause instanceof Error ? cause.message : "Could not check this source mapping file.");
    } finally {
      if (id === generation.current) setBusy(false);
    }
  }

  const containsSim = result?.lineage?.containsSim ?? false;
  const structurallyReady = result?.status === "READY" && result.valid && result.configuration !== null && result.context !== null && result.lineage !== null;
  const canLoad = structurallyReady && sourceMapPacketText !== "" && (allowSim || !containsSim);
  const rows = result?.context ? evidencePreview(result.context) : [];
  const asOf = result?.context ? timestampMicros(result.context.as_of) : null;
  const evidenceRows = asOf === null ? [] : rows.map(row => ({ ...row, status: evidenceStatus(row.evidence, asOf) }));
  const evidenceCounts = evidenceRows.reduce<Record<string, number>>((counts, row) => {
    counts[row.status] = (counts[row.status] ?? 0) + 1;
    return counts;
  }, {});

  function load() {
    if (!canLoad || !result?.configuration || !result.context || !result.lineage) return;
    if (!sourceMapPacketText) return;
    onLoad({ configuration: result.configuration, context: result.context, containsSim, lineage: result.lineage, sourceMapPacketText });
    onClose();
  }

  function downloadReceipt() {
    if (!structurallyReady || !result?.configuration || !result.context || !result.lineage) return;
    downloadJson("SXU_preflight_receipt.json", {
      receipt_version: "sxu-preflight-receipt/1",
      status: result.status,
      origin_authenticated: false,
      lineage: result.lineage,
      summary: result.summary,
      findings: result.findings,
      normalized_configuration: result.configuration,
      normalized_context: result.context,
      qualification: "Structural preflight only. Source identity and evidence origin are supplied claims; no solve, balance verification, baseline comparison or funding action ran.",
    });
  }

  return <Modal open={open} onClose={onClose} label="Offline source preflight" className="max-h-[90vh] w-full max-w-5xl scroll-pt-32 overflow-y-auto rounded-lg border border-term-border bg-term-panel text-term-text shadow-2xl">
    <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-term-border bg-term-panel px-4 py-3">
      <div><h2 className="text-base font-semibold text-term-amber">Offline source preflight</h2><p className="mt-1 text-xs text-term-text-dim">Map a versioned source export into the existing SXU book and evidence contracts before choosing to load it.</p></div>
      <button type="button" className="term-btn" onClick={onClose} aria-label="Close offline source preflight">Close</button>
    </div>
    <div className="space-y-4 p-4 text-xs text-term-text-dim">
      <p className="rounded border border-term-amber/25 bg-term-amber/5 p-3">Use fictional or explicitly approved data. This check runs locally in the browser: it does not solve a book, authenticate an origin, verify a funding balance, or contact a provider. Source-system names, export IDs, timestamps and reconciliation labels remain supplied claims. A READY result means the mapped structure passes the declared checks; it is not production approval.</p>
      <label className="block font-semibold text-term-text" htmlFor="sxu-source-map-file">Source mapping JSON</label>
      <input ref={fileInput} id="sxu-source-map-file" type="file" accept=".json,application/json" onChange={event => void inspectFile(event)} className="block w-full rounded border border-term-border bg-term-panel-2 p-2 text-term-text" />
      <p className="text-[10px]">Expected <code>sxu-source-map/1</code> JSON, at most 512 KiB. The existing workspace JSON/CSV import remains available for book-only files.</p>
      {busy && <p role="status">Checking field mapping, book limits and evidence binding…</p>}
      {error && <p role="alert" className="text-term-down">{error} No normalized book was loaded.</p>}
      {result && <section aria-label="Normalized source preflight result" className="space-y-4">
        <div className={`rounded border p-3 ${result.status === "READY" ? "border-term-up/40 text-term-up" : "border-term-down/40 text-term-down"}`} role={result.status === "READY" ? "status" : "alert"}>
          <p className="font-semibold">{result.status === "READY" ? "READY · structurally mapped for review" : "BLOCKED · correct the source file before loading"}</p>
          <p className="mt-1 text-[10px]">{fileName} · supplied evidence origin remains unauthenticated · no solve or funding action ran.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <section aria-label="Normalized book preview" className="scroll-mt-32 space-y-2 rounded border border-term-border p-3">
            <h3 className="font-semibold text-term-text">Normalized book preview</h3>
            {result.summary && result.lineage ? <dl className="grid grid-cols-1 gap-y-1 text-[11px] sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-x-3">
              <dt>Sources / uses</dt><dd>{result.summary.sources} / {result.summary.uses}</dd>
              <dt>Currency / amount unit</dt><dd>{result.summary.currency} / {result.summary.amountUnit} · native units, with no scale or FX conversion</dd>
              <dt>Analysis as-of</dt><dd>{result.summary.asOf}</dd>
              <dt>Current plan</dt><dd>{result.summary.baselinePresent ? "Declared; comparability and savings unchecked" : "Absent; no savings claim"}</dd>
              <dt>Source mode</dt><dd>{containsSim ? "Contains SIM records" : "No SIM marker; origin unverified"}</dd>
              <dt>Origin authenticated</dt><dd>No; source identity and evidence remain supplied claims</dd>
              <dt>Source system</dt><dd>{result.lineage.sourceSystem} (supplied claim)</dd>
              <dt>Source book ID</dt><dd>{result.lineage.sourceBookId} (supplied claim; retained when the workspace makes a local copy)</dd>
              <dt>Export ID / time</dt><dd>{result.lineage.exportId} · {result.lineage.exportedAt}</dd>
              <dt>Configuration hash</dt><dd className="min-w-0 break-all">{result.lineage.configurationHash}</dd>
            </dl> : <p>Book preview unavailable until the file passes structural mapping.</p>}
            {result.configuration && <p className="text-[10px]">{result.configuration.sources.length} sources, {result.configuration.uses.length} uses and {result.configuration.compatibility.filter(rule => rule.status === "allowed").length} explicit allowed pairs. A source label or category never grants eligibility.</p>}
          </section>
          <section aria-label="Preflight findings" className="space-y-2 rounded border border-term-border p-3">
            <h3 className="font-semibold text-term-text">Preflight findings</h3>
            {result.findings.length ? <div className="max-h-64 overflow-y-auto"><ul className="space-y-2">{result.findings.map((finding, index) => <li key={`${finding.path}-${index}`} className="rounded border border-term-border p-2"><span className={finding.severity === "error" ? "font-semibold text-term-down" : "font-semibold text-term-amber"}>{finding.severity.toUpperCase()}</span> <code className="break-all text-term-text">{finding.path}</code><p className="mt-1">{finding.message}</p></li>)}</ul></div> : <p>No field mapping findings. Data origin and business meaning still require independent review.</p>}
          </section>
        </div>
        {result.context && <section aria-label="Mapped evidence preview" className="space-y-2 rounded border border-term-border p-3">
          <h3 className="font-semibold text-term-text">Mapped evidence preview</h3>
          <p className="text-[10px]">Evidence status at the supplied as-of: {Object.entries(evidenceCounts).map(([status, count]) => `${status} ${count}`).join(" · ")}. These are freshness and reconciliation classifications, not authenticated-origin findings. Every origin and clock below is a supplied claim. Showing {Math.min(evidenceRows.length, 25)} of {evidenceRows.length} fields.</p>
          <div className="overflow-x-auto" role="region" aria-label="Scrollable mapped evidence" tabIndex={0}><table className="w-full min-w-[850px] text-left text-[11px]"><thead><tr><th>Record</th><th>Field</th><th>Status</th><th>Reconciliation</th><th>Provenance</th><th>Origin claim</th><th>Effective / captured / expiry</th></tr></thead><tbody>{evidenceRows.slice(0, 25).map((row, index) => <tr key={`${row.id}-${row.field}-${index}`} className="border-t border-term-border"><td className="py-1 pr-2">{row.id}</td><td className="pr-2">{row.field}</td><td className="pr-2">{row.status}</td><td className="pr-2">{row.evidence?.reconciliation ?? "MISSING"}</td><td className="pr-2">{row.evidence?.provenance ?? "—"}</td><td className="pr-2">{row.evidence?.origin ?? "—"}</td><td>{row.evidence ? [row.evidence.effective_at, row.evidence.captured_at, row.evidence.expires_at].map(value => value ?? "—").join(" / ") : "—"}</td></tr>)}</tbody></table></div>
        </section>}
        {structurallyReady && containsSim && !allowSim && <p role="alert" className="text-term-down">This mapped book or evidence contains SIM records. Turn SIM on before loading it into the workspace.</p>}
        <div className="flex flex-wrap gap-2"><button type="button" className="term-btn disabled:opacity-40" disabled={!canLoad} onClick={load}>Load checked book and evidence</button><button type="button" className="term-btn disabled:opacity-40" disabled={!structurallyReady} onClick={() => result.configuration && downloadJson("SXU_checked_configuration.json", result.configuration)}>Download normalized book JSON</button><button type="button" className="term-btn disabled:opacity-40" disabled={!structurallyReady} onClick={() => result.context && downloadJson("SXU_checked_evidence.json", result.context)}>Download evidence JSON</button><button type="button" className="term-btn disabled:opacity-40" disabled={!structurallyReady} onClick={downloadReceipt}>Download preflight receipt JSON</button></div>
        <p className="text-[10px]">Loading makes an explicit workspace copy. The book auto-saves in this browser; mapped evidence and claimed source lineage are held only for the selected book in this session. Export the preflight receipt to preserve the mapping, findings and source book ID. A verified solve and a separate trusted-origin review remain necessary before making funding or savings claims.</p>
      </section>}
    </div>
  </Modal>;
}
