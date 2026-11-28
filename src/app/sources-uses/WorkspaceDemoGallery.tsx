import { useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { solveWorkspace } from "@/lib/sourcesUsesClient";
import { createDemoConfiguration, DEMO_PACKS, DEMO_PACK_VERSION, type DemoPack } from "@/lib/sourcesUsesDemoPacks";

type SolveArtifact = Awaited<ReturnType<typeof solveWorkspace>>;
type Comparison = {
  key: string;
  baseConfiguration: SourcesUsesConfiguration;
  scenarioConfiguration: SourcesUsesConfiguration;
  base: SolveArtifact;
  scenario: SolveArtifact;
};
type InputChange = { field: string; before: string; after: string };

const number = (value: number) => value.toLocaleString(undefined, { maximumFractionDigits: 6 });
const signed = (value: number) => value > 0 ? `+${number(value)}` : number(value);
const display = (value: unknown) => value === null || value === undefined ? "—" : typeof value === "number" ? number(value) : String(value);

/** Compare actual case inputs so the walkthrough cannot drift from its displayed books. */
function changedInputs(base: SourcesUsesConfiguration, scenario: SourcesUsesConfiguration): InputChange[] {
  const changes: InputChange[] = [];
  const fields = (label: string, before: object, after: object, names: string[]) => {
    const left = before as Record<string, unknown>, right = after as Record<string, unknown>;
    for (const name of names) {
      if (JSON.stringify(left[name]) !== JSON.stringify(right[name])) {
        changes.push({ field: `${label} · ${name}`, before: display(left[name]), after: display(right[name]) });
      }
    }
  };
  for (const source of scenario.sources) {
    const prior = base.sources.find(row => row.id === source.id);
    if (prior) fields(`Source ${source.label} (${source.id})`, prior, source, ["amount", "costBps", "haircutPct", "tenorDays", "priorityTier", "minimum", "maximum", "lotSize", "currency", "legalEntity", "internality"]);
    else changes.push({ field: `Source ${source.id}`, before: "Absent", after: "Added" });
  }
  for (const source of base.sources) if (!scenario.sources.some(row => row.id === source.id)) changes.push({ field: `Source ${source.id}`, before: "Present", after: "Removed" });
  for (const use of scenario.uses) {
    const prior = base.uses.find(row => row.id === use.id);
    if (prior) fields(`Use ${use.label} (${use.id})`, prior, use, ["amount", "bidBps", "tenorDays", "priorityTier", "minimum", "maximum", "lotSize", "currency", "legalEntity", "policy", "shortfallPenaltyBps"]);
    else changes.push({ field: `Use ${use.id}`, before: "Absent", after: "Added" });
  }
  for (const use of base.uses) if (!scenario.uses.some(row => row.id === use.id)) changes.push({ field: `Use ${use.id}`, before: "Present", after: "Removed" });
  const ruleKey = (rule: { sourceId: string; useId: string }) => `${rule.sourceId} → ${rule.useId}`;
  for (const rule of scenario.compatibility) {
    const prior = base.compatibility.find(row => ruleKey(row) === ruleKey(rule));
    if (prior) fields(`Eligibility ${ruleKey(rule)}`, prior, rule, ["status"]);
    else changes.push({ field: `Eligibility ${ruleKey(rule)}`, before: "Unspecified", after: rule.status });
  }
  for (const rule of base.compatibility) if (!scenario.compatibility.some(row => ruleKey(row) === ruleKey(rule))) changes.push({ field: `Eligibility ${ruleKey(rule)}`, before: rule.status, after: "Unspecified" });
  return changes;
}

function flowChanges(base: SolveArtifact, scenario: SolveArtifact) {
  const key = (flow: { source_id: string; use_id: string }) => JSON.stringify([flow.source_id, flow.use_id]);
  const left = new Map(base.result.flows.map(flow => [key(flow), flow]));
  const right = new Map(scenario.result.flows.map(flow => [key(flow), flow]));
  return [...new Set([...left.keys(), ...right.keys()])].sort().map(id => {
    const before = left.get(id), after = right.get(id);
    return {
      id,
      source: before?.source_id ?? after?.source_id ?? "",
      use: before?.use_id ?? after?.use_id ?? "",
      beforeNominal: before?.nominal ?? 0,
      afterNominal: after?.nominal ?? 0,
      beforeCoverage: before?.coverage ?? 0,
      afterCoverage: after?.coverage ?? 0,
    };
  }).filter(row => Math.abs(row.afterNominal - row.beforeNominal) > 1e-8
    || Math.abs(row.afterCoverage - row.beforeCoverage) > 1e-8);
}

function exportComparison(pack: DemoPack, scenarioId: string, changes: InputChange[], comparison: Comparison) {
  const payload = {
    schema_version: "sxu-demo-comparison/1",
    demo_pack_version: DEMO_PACK_VERSION,
    pack_id: pack.id,
    scenario_id: scenarioId,
    units: { currency: "USD", amounts: "USD millions", annual_cost: "USD millions/year", rates: "basis points" },
    assumptions: pack.assumptions,
    decision_checklist: pack.decisionChecklist,
    decision_limits: pack.limits,
    next_analysis: pack.nextAnalysis,
    changed_inputs: changes,
    base: { configuration: comparison.baseConfiguration, ...comparison.base },
    scenario: { configuration: comparison.scenarioConfiguration, ...comparison.scenario },
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `SXU_demo_${pack.id}_${scenarioId}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export function WorkspaceDemoGallery({ open, onClose, onLoad, allowSim }: {
  open: boolean;
  onClose: () => void;
  onLoad: (configuration: SourcesUsesConfiguration) => void;
  allowSim: boolean;
}) {
  const [packId, setPackId] = useState<string>(DEMO_PACKS[0].id);
  const [scenarioId, setScenarioId] = useState("stress");
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const pack = DEMO_PACKS.find(item => item.id === packId) ?? DEMO_PACKS[0];
  const scenario = pack.variants.find(item => item.id === scenarioId && item.id !== "base") ?? pack.variants.find(item => item.id !== "base")!;
  const key = `${pack.id}/${scenario.id}/${allowSim}`;
  const books = useMemo(() => ({
    base: createDemoConfiguration(pack.id, "base", `demo-${pack.id}-base`),
    scenario: createDemoConfiguration(pack.id, scenario.id, `demo-${pack.id}-${scenario.id}`),
  }), [pack.id, scenario.id]);
  const changes = useMemo(() => changedInputs(books.base, books.scenario), [books]);
  const visible = open && allowSim && comparison?.key === key ? comparison : null;
  const comparable = Boolean(visible && visible.base.result.status === "optimal" && visible.base.result.verified && visible.base.result.totals && visible.scenario.result.status === "optimal" && visible.scenario.result.verified && visible.scenario.result.totals && visible.base.result.currency === visible.scenario.result.currency);

  useEffect(() => {
    generation.current++;
    active.current?.abort();
    active.current = null;
    setComparison(null);
    setError("");
    setBusy(false);
    return () => {
      generation.current++;
      active.current?.abort();
      active.current = null;
    };
  }, [open, key]);

  async function run() {
    if (!allowSim || !open || busy || changes.length === 0) return;
    generation.current++;
    active.current?.abort();
    const id = generation.current, controller = new AbortController();
    active.current = controller;
    setComparison(null);
    setError("");
    setBusy(true);
    try {
      // The local service runs one active subprocess; solve sequentially.
      const base = await solveWorkspace(books.base, controller.signal, allowSim);
      const scenarioResult = await solveWorkspace(books.scenario, controller.signal, allowSim);
      if (generation.current === id && !controller.signal.aborted) {
        setComparison({ key, baseConfiguration: books.base, scenarioConfiguration: books.scenario, base, scenario: scenarioResult });
      }
    } catch (cause) {
      if (generation.current === id && !controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Demo comparison unavailable.");
    } finally {
      if (generation.current === id) {
        active.current = null;
        setBusy(false);
      }
    }
  }

  function load(variantId: string) {
    if (!allowSim) return;
    onLoad(createDemoConfiguration(pack.id, variantId));
    onClose();
  }

  const resultSummary = (artifact: SolveArtifact) => {
    const result = artifact.result;
    const verified = result.status === "optimal" && result.verified && result.totals;
    return <>
      <p className={verified ? "font-semibold text-term-up" : "font-semibold text-term-amber"}>{verified ? "Verified LP allocation" : `No allocation · ${result.status}`}</p>
      <p className="break-all text-[10px] text-term-text-mute">Configuration {result.configuration_hash} · request {result.request_hash}</p>
      {verified && <p>Coverage {number(result.totals!.coverage)} / {number(result.totals!.demand)} USD millions · annual funding cost {number(result.totals!.funding_cost_annual)} USD millions/year · unmet demand {number(result.totals!.shortfall)} USD millions</p>}
      {result.diagnostic && <p role="alert" className="text-term-down">Hard funding gap {number(result.diagnostic.minimum_hard_gap)} USD millions; no partial or substitute allocation is shown.</p>}
      {!verified && !result.diagnostic && <p>No verified allocation or economic comparison is available for this run.</p>}
    </>;
  };

  return <Modal open={open} onClose={onClose} label="Fictional demo gallery" className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-lg border border-term-border bg-term-panel text-term-text shadow-2xl">
    <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-term-border bg-term-panel px-4 py-3">
      <div><h2 className="text-base font-semibold text-term-amber">Fictional SXU demo gallery</h2><p className="mt-1 text-xs text-term-text-dim">Opt-in, versioned examples of the verified workspace LP. Existing workspace templates remain empty guides.</p></div>
      <button type="button" className="term-btn" onClick={onClose} aria-label="Close fictional demo gallery">Close</button>
    </div>
    <div className="space-y-4 p-4 text-xs text-term-text-dim">
      <p className="rounded border border-term-amber/25 bg-term-amber/5 p-3">All demo sources, obligations, eligibility and assumptions are fictional SIM records. Amounts are USD millions. These books use one currency and the local verified continuous LP. They contain no authenticated provider data or execution authority. This comparison establishes neither timely margin coverage nor realized savings. The browser Synthetic PoC uses a different objective, so its allocations can differ from this workspace service.</p>
      {!allowSim && <p role="alert" className="rounded border border-term-down p-3 text-term-down">SIM is off. Turn SIM on before loading or running a fictional demo.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <label className="block font-semibold text-term-text" htmlFor="sxu-demo-pack">Demo pack</label>
          <select id="sxu-demo-pack" className="w-full rounded border border-term-border bg-term-panel-2 p-2 text-term-text" value={pack.id} onChange={event => { setPackId(event.target.value); setScenarioId("stress"); }}>{DEMO_PACKS.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select>
          <div><h3 className="font-semibold text-term-text">{pack.question}</h3><p className="mt-1">{pack.summary}</p></div>
          <div><h4 className="font-semibold text-term-text">Declared assumptions</h4><ul className="ml-5 mt-1 list-disc space-y-1">{pack.assumptions.map(item => <li key={item}>{item}</li>)}</ul></div>
          <section aria-label="Demo decision checklist" className="space-y-2 rounded border border-term-border p-3">
            <h4 className="font-semibold text-term-text">Decision checklist</h4>
            <dl className="space-y-2">
              <div><dt className="font-semibold text-term-up">Supported by this demo</dt><dd>{pack.decisionChecklist.supported}</dd></div>
              <div><dt className="font-semibold text-term-amber">Unavailable without further evidence</dt><dd>{pack.decisionChecklist.unavailable}</dd></div>
              <div><dt className="font-semibold text-term-text">Next workspace panel after loading</dt><dd>{pack.decisionChecklist.nextPanel}. {pack.nextAnalysis}</dd></div>
            </dl>
          </section>
          <div><h4 className="font-semibold text-term-text">Decision limits</h4><ul className="ml-5 mt-1 list-disc space-y-1">{pack.limits.map(item => <li key={item}>{item}</li>)}</ul></div>
        </div>
        <div className="space-y-3">
          <fieldset><legend className="font-semibold text-term-text">Scenario</legend><div className="mt-2 space-y-2">{pack.variants.filter(item => item.id !== "base").map(item => <label key={item.id} className="flex cursor-pointer items-start gap-2 rounded border border-term-border bg-term-panel-2 p-2"><input type="radio" name="sxu-demo-scenario" value={item.id} aria-label={`${item.id === "stress" ? "Stress" : "Failure"} scenario: ${item.title}`} checked={scenario.id === item.id} onChange={() => setScenarioId(item.id)} /><span><span className="font-semibold text-term-text">{item.title}</span><span className="ml-2 text-[10px] uppercase text-term-amber">Expected {item.expectedStatus}</span><span className="mt-1 block">{item.changeSummary.join("; ")}</span></span></label>)}</div></fieldset>
          <div className="flex flex-wrap gap-2"><button type="button" className="term-btn disabled:opacity-40" disabled={!allowSim} onClick={() => load("base")}>Load base into workspace</button><button type="button" className="term-btn disabled:opacity-40" disabled={!allowSim} onClick={() => load(scenario.id)}>Load selected scenario into workspace</button></div>
          <p className="text-[10px]">Loading creates a separate editable SIM configuration in this browser. A comparison runs only when requested and does not replace a saved book.</p>
        </div>
      </div>
      <section aria-label="Actual demo input changes" className="space-y-2 rounded border border-term-border p-3">
        <h3 className="font-semibold text-term-text">Actual input changes: base → {scenario.title}</h3>
        <div className="overflow-x-auto" role="region" aria-label="Scrollable demo input changes" tabIndex={0}><table className="w-full min-w-[500px] text-left text-[11px]"><thead><tr><th>Field</th><th>Base</th><th>Scenario</th></tr></thead><tbody>{changes.map(row => <tr key={row.field} className="border-t border-term-border"><td className="py-1 pr-2">{row.field}</td><td className="pr-2">{row.before}</td><td>{row.after}</td></tr>)}</tbody></table></div>
        {changes.length === 0 && <p>No modeled input differs; check this demo pack before relying on its comparison.</p>}
      </section>
      <div className="flex flex-wrap items-center gap-3"><button type="button" className="term-btn aria-disabled:opacity-40" aria-disabled={!allowSim || busy || changes.length === 0} onClick={() => void run()}>{busy ? "Solving both demo books…" : "Run guided comparison"}</button><p className="text-[10px]">Each book is independently solved and verified by the local service. No facility draw or trade is executed.</p></div>
      {busy && <p role="status">Checking base and scenario books…</p>}
      {error && <p role="alert" className="text-term-down">{error} No comparison or substitute allocation is displayed.</p>}
      {visible && <section data-testid="demo-comparison" aria-label="Guided demo result" className="space-y-3 rounded border border-term-border bg-term-panel-2 p-3">
        <div className="grid gap-3 md:grid-cols-2">
          <div data-testid="demo-base-result" className="space-y-1 rounded border border-term-border p-3"><h3 className="font-semibold text-term-text">Base book</h3>{resultSummary(visible.base)}</div>
          <div data-testid="demo-variant-result" className="space-y-1 rounded border border-term-border p-3"><h3 className="font-semibold text-term-text">{scenario.title}</h3>{resultSummary(visible.scenario)}</div>
        </div>
        {(visible.base.result.status !== "optimal" || !visible.base.result.verified) && <p role="alert" className="text-term-down">The base book did not return its declared verified allocation. Review the book and service before using this demo.</p>}
        {visible.scenario.result.status !== scenario.expectedStatus && <p role="alert" className="text-term-down">Observed scenario status differs from the pack's declared expectation. Review the book and service before using this demo.</p>}
        {comparable && visible.base.result.totals && visible.scenario.result.totals ? <>
          <div className="overflow-x-auto" role="region" aria-label="Scrollable demo scenario comparison" tabIndex={0}><table aria-label="Demo scenario comparison" className="w-full min-w-[500px] text-left text-[11px]"><thead><tr><th>Modeled measure</th><th>Base</th><th>Scenario</th><th>Change</th></tr></thead><tbody>{([
            ["Demand (USD millions)", visible.base.result.totals.demand, visible.scenario.result.totals.demand],
            ["Coverage (USD millions)", visible.base.result.totals.coverage, visible.scenario.result.totals.coverage],
            ["Shortfall (USD millions)", visible.base.result.totals.shortfall, visible.scenario.result.totals.shortfall],
            ["Annual funding cost (USD millions/year)", visible.base.result.totals.funding_cost_annual, visible.scenario.result.totals.funding_cost_annual],
            ["Annual objective (USD millions/year)", visible.base.result.totals.objective_annual, visible.scenario.result.totals.objective_annual],
          ] as const).map(([label, before, after]) => <tr key={label} className="border-t border-term-border"><td className="py-1 pr-2">{label}</td><td>{number(before)}</td><td>{number(after)}</td><td>{signed(after - before)}</td></tr>)}</tbody></table></div>
          <h4 className="font-semibold text-term-text">Changed funding flows</h4>
          {flowChanges(visible.base, visible.scenario).length ? <div className="overflow-x-auto" role="region" aria-label="Scrollable demo funding flows" tabIndex={0}><table aria-label="Demo funding flow changes" className="w-full min-w-[850px] text-left text-[11px]"><thead><tr><th>Source → use</th><th>Base nominal</th><th>Scenario nominal</th><th>Nominal change</th><th>Base coverage</th><th>Scenario coverage</th><th>Coverage change</th></tr></thead><tbody>{flowChanges(visible.base, visible.scenario).map(row => <tr key={row.id} className="border-t border-term-border"><td className="py-1 pr-2">{row.source} → {row.use}</td><td>{number(row.beforeNominal)}</td><td>{number(row.afterNominal)}</td><td>{signed(row.afterNominal - row.beforeNominal)}</td><td>{number(row.beforeCoverage)}</td><td>{number(row.afterCoverage)}</td><td>{signed(row.afterCoverage - row.beforeCoverage)}</td></tr>)}</tbody></table></div> : <p>No lane nominal draw or delivered coverage changed.</p>}
          <p className="text-[10px]">Flow amounts are fictional USD millions. Coverage is after source haircuts; nominal draw and delivered coverage may differ. These are modeled scenario differences, not realized savings or proof that one lane caused another to move. Both runs passed independent allocation checks.</p>
        </> : <p role="status" className="text-term-amber">A comparable verified allocation is unavailable for at least one book. Allocation and cost changes are withheld.</p>}
        <button type="button" className="term-btn" onClick={() => exportComparison(pack, scenario.id, changes, visible)}>Export comparison JSON</button>
      </section>}
    </div>
  </Modal>;
}
