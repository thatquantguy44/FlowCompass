import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import type { AnalysisContext } from "@/lib/sourcesUsesAnalysis";
import { checkCaseBundle, MAX_CASE_BUNDLE_BYTES, type CheckedCaseBundle } from "@/lib/sourcesUsesCaseBundle";
import type { DataPreflightLineage } from "@/lib/sourcesUsesDataPreflight";

export interface ReplayLoad {
  configuration: SourcesUsesConfiguration;
  context: AnalysisContext;
  containsSim: boolean;
  sourceLineage: DataPreflightLineage | null;
  sourceMapPacketText: string | null;
}

/** Offline historical replay preview. Loading only copies inputs; it never reuses stored results as a current solve. */
export function WorkspaceCaseReplay({ open, onClose, onLoad, allowSim }: {
  open: boolean;
  onClose: () => void;
  onLoad: (checked: ReplayLoad) => void;
  allowSim: boolean;
}) {
  const [fileName, setFileName] = useState("");
  const [checked, setChecked] = useState<CheckedCaseBundle | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      generation.current++;
      setFileName("");
      setChecked(null);
      setError("");
      setBusy(false);
      if (input.current) input.current.value = "";
    }
    return () => { generation.current++; };
  }, [open]);

  async function inspect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    const id = ++generation.current;
    setFileName(file.name);
    setChecked(null);
    setError("");
    setBusy(true);
    try {
      if (file.size > MAX_CASE_BUNDLE_BYTES) throw new Error("Case bundle exceeds 2 MiB.");
      const value = await checkCaseBundle(await file.text());
      if (id === generation.current) setChecked(value);
    } catch (cause) {
      if (id === generation.current) setError(cause instanceof Error ? cause.message : "Could not check this case bundle.");
    } finally {
      if (id === generation.current) setBusy(false);
    }
  }

  const canLoad = checked !== null && (allowSim || !checked.containsSim);
  function load() {
    if (!checked || !canLoad) return;
    onLoad({ configuration: checked.configuration, context: checked.context,
      containsSim: checked.containsSim, sourceLineage: checked.sourceLineage,
      sourceMapPacketText: checked.sourceMapPacketText });
    onClose();
  }

  return <Modal open={open} onClose={onClose} label="Replay case bundle" className="max-h-[90vh] w-full max-w-4xl scroll-pt-32 overflow-y-auto rounded-lg border border-term-border bg-term-panel text-term-text shadow-2xl">
    <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-term-border bg-term-panel px-4 py-3">
      <div><h2 className="text-base font-semibold text-term-amber">Replay case bundle</h2><p className="mt-1 text-xs text-term-text-dim">Check a versioned historical case before copying its book and evidence into this workspace.</p></div>
      <button type="button" className="term-btn" onClick={onClose} aria-label="Close replay case bundle">Close</button>
    </div>
    <div className="space-y-4 p-4 text-xs text-term-text-dim">
      <p className="rounded border border-term-amber/25 bg-term-amber/5 p-3">The stored solve and analysis are historical. This local check recomputes their identities and verifies the saved calculations; it does not contact the solver, authenticate source origin, or make a fresh funding claim. Loading makes a new editable copy. Run Solve funding book and Analyze evidence and current plan again for current results.</p>
      <label className="block font-semibold text-term-text" htmlFor="sxu-case-bundle-file">Case bundle JSON</label>
      <input ref={input} id="sxu-case-bundle-file" type="file" accept=".json,application/json" onChange={event => void inspect(event)} className="block w-full rounded border border-term-border bg-term-panel-2 p-2 text-term-text" />
      <p className="text-[10px]">Expected <code>sxu-case-bundle/1</code> JSON, at most 2 MiB. Use fictional or explicitly approved data.</p>
      {busy && <p role="status">Checking stored identities, units, source mapping and historical results…</p>}
      {error && <p role="alert" className="text-term-down">BLOCKED · {error} No book or result was loaded.</p>}
      {checked && <section aria-label="Checked case bundle" className="space-y-3 rounded border border-term-up/40 p-3">
        <p role="status" className="font-semibold text-term-up">CHECKED · historical case is structurally consistent</p>
        <p>{fileName} · origin unauthenticated · {checked.containsSim ? "contains SIM" : "no SIM marker"}</p>
        <dl className="grid grid-cols-1 gap-y-1 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-x-3">
          <dt>Source</dt><dd>{checked.bundle.source.kind === "source_map" ? "Offline source-map packet (supplied claim)" : `Pinned fictional gallery book · ${checked.bundle.source.demo?.pack_id} / ${checked.bundle.source.demo?.variant_id}`}</dd>
          <dt>Currency / amount unit</dt><dd>{checked.bundle.units.currency} / {checked.bundle.units.amount_unit} · no conversion applied</dd>
          <dt>Book</dt><dd>{checked.configuration.name} · {checked.configuration.sources.length} sources / {checked.configuration.uses.length} uses</dd>
          <dt>As-of</dt><dd>{checked.context.as_of}</dd>
          <dt>Saved solve</dt><dd>{checked.bundle.artifact.result.solve.status} · verified {String(checked.bundle.artifact.result.solve.verified)} · historical only</dd>
          <dt>Evidence status</dt><dd>{checked.bundle.artifact.result.analysis.evidence_summary.replaceAll("_", " ")}</dd>
          <dt>Configuration hash</dt><dd className="min-w-0 break-all">{checked.bundle.identities.configuration_hash}</dd>
          <dt>Request hash</dt><dd className="min-w-0 break-all">{checked.bundle.identities.request_hash}</dd>
          <dt>Analysis hash</dt><dd className="min-w-0 break-all">{checked.bundle.identities.analysis_hash}</dd>
          <dt>Input / result hashes</dt><dd className="min-w-0 break-all">{checked.bundle.identities.inputs_hash} / {checked.bundle.identities.results_hash}</dd>
        </dl>
        {checked.sourceLineage && <p>Source book {checked.sourceLineage.sourceBookId} · export {checked.sourceLineage.exportId}. Both are supplied claims; origin is not authenticated.</p>}
        {checked.containsSim && !allowSim && <p role="alert" className="text-term-down">This case contains SIM records. Turn SIM on before loading it.</p>}
        <button type="button" className="term-btn disabled:opacity-40" disabled={!canLoad} onClick={load}>Load checked inputs for fresh analysis</button>
      </section>}
    </div>
  </Modal>;
}
