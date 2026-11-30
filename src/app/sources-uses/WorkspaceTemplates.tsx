import { Modal } from "@/components/ui/Modal";

export const workspaceTemplates = [
  {
    name: "Daily funding allocation",
    purpose: "Match today's available cash and facilities to known obligations.",
    sources: "Firm cash, customer free credits, securities-lending cash, repo, CP and revolver lines; enter capacity, rate, haircut and legal entity for each.",
    uses: "CCP margin, liquidity buffer, settlement needs, reserve requirements and matched funding uses; enter amount, hard or soft policy and priority tier.",
    followUp: "Attach dated capacity and obligation evidence; compare a supplied current plan only when it is comparable.",
  },
  {
    name: "Repo refinancing",
    purpose: "Test which eligible sources can replace funding that matures or does not roll.",
    sources: "Current repo lines and replacement facilities, with lender, maturity, available capacity and haircut evidence.",
    uses: "Maturing funding and matched-book obligations, with entity, asset class, amount and priority.",
    followUp: "Add source maturity evidence, then run the 1/7/30-day rollover analysis with a declared retention percentage.",
  },
  {
    name: "Margin-call coverage",
    purpose: "Check funding coverage and timing for margin or settlement calls.",
    sources: "Available cash, repo and facilities, with source availability, cutoff and time-to-cash evidence.",
    uses: "CCP and bilateral margin or settlement calls, with amount, priority and payment deadline.",
    followUp: "Create the timing template and enter actual deadlines and calendar decisions before claiming timely coverage.",
  },
  {
    name: "Funding-cost review",
    purpose: "Compare a verified proposed allocation with a supplied current allocation and rate evidence.",
    sources: "Funding lines with declared all-in rates; add lane charges only where separately evidenced.",
    uses: "Obligations funded by the current and proposed plans over the same currency and horizon.",
    followUp: "Enter a comparable baseline and firm rate components; load qualified benchmarks before cost attribution.",
  },
  {
    name: "Payment-day triage",
    purpose: "Prioritize fictional payroll, tax, supplier, margin and settlement uses against declared same-day funding.",
    sources: "Declared cash and facilities, with capacity, availability, cutoff and cost recorded explicitly.",
    uses: "Payroll, tax, supplier, margin and settlement obligations, each marked hard or soft with an explicit priority tier.",
    followUp: "Run the amount allocation, then use the intraday timeline with declared deadlines before making a timely-coverage claim.",
  },
  {
    name: "Liquidity contingency",
    purpose: "Test the modeled effect of losing or reducing one or more declared funding sources.",
    sources: "Base funding lines and separately declared stressed retained capacities; do not infer a disruption from a label.",
    uses: "Prioritized hard and soft funding obligations under the same explicit eligibility rules.",
    followUp: "Use Funding resilience and rollover or Contingency funding and reverse stress with declared shocks and fixed horizons.",
  },
  {
    name: "Repo/refinancing maturity cliff",
    purpose: "Test a declared non-roll and its eligible replacement-funding gap.",
    sources: "Declared repo capacity, maturity evidence and replacement facilities; no collateral workflow is included.",
    uses: "Hard funding obligations that must remain covered after the modeled repo reduction.",
    followUp: "Add dated maturity and counterparty evidence, then run a 1/7/30-day rollover what-if with an explicit retained percentage.",
  },
  {
    name: "Counterparty outage",
    purpose: "Remove one declared funding source and show which uses lose modeled coverage.",
    sources: "A fictional diversified funding set with one source explicitly set to unavailable in the scenario.",
    uses: "Hard and soft obligations whose eligibility remains explicit after the source outage.",
    followUp: "Compare fresh verified base and outage solves; a source removal is a user-declared what-if, not a real counterparty event.",
  },
  {
    name: "Cost of resilience",
    purpose: "Compare a lower-cost declared funding mix with a more resilient declared alternative.",
    sources: "Funding lines with explicit capacities and annual costs in the same currency and horizon.",
    uses: "The same prioritized obligations for both base and resilience scenarios.",
    followUp: "Use Funding-cost attribution only after supplying a comparable current plan and qualified rate evidence.",
  },
  {
    name: "Intraday settlement timing",
    purpose: "Check whether modeled funding becomes available before fictional payment deadlines.",
    sources: "Declared instruction, availability, cutoff, time-to-cash and calendar information for each funding source.",
    uses: "Margin, settlement and other payment obligations with explicit fictional deadlines.",
    followUp: "Use the Intraday funding timeline; unknown, stale or missing timing withholds a timely-coverage conclusion.",
  },
  {
    name: "Legal-entity ring fence",
    purpose: "Show a hard gap when another entity has spare cash but every cross-entity lane is denied.",
    sources: "Entity-specific cash and declared facilities with explicit legal-entity values.",
    uses: "Entity-specific payment obligations with every source-to-use pair marked allowed or denied.",
    followUp: "Inspect Compatibility; spare cash never creates an allowed transfer or legal permission.",
  },
  {
    name: "Fund redemption / capital-call coverage",
    purpose: "Prioritize fictional redemptions, capital calls, fees and margin against declared funding sources.",
    sources: "Fictional cash, repo and facility capacities with explicit costs and eligibility only.",
    uses: "Redemptions, capital calls, fees and margin with hard or soft priority policies.",
    followUp: "Use the verified allocation for modeled coverage only; facility availability and payment timing require separate declared evidence.",
  },
  {
    name: "Acquisition / close-day bridge",
    purpose: "Determine whether declared sources cover fictional close-day hard obligations.",
    sources: "Declared cash, bridge facilities and other eligible funding capacity in one currency.",
    uses: "Fictional purchase, tax, fee and settlement obligations marked hard where full cover is required.",
    followUp: "Compare the base and stressed capacities; the model does not establish closing conditions, authority or execution.",
  },
  {
    name: "Data-quality fire drill",
    purpose: "Make unsupported, stale, future-dated or mismatched fictional input visible before an allocation is used.",
    sources: "A versioned fictional source-map packet with declared capacities, rates and evidence clocks.",
    uses: "Fictional obligations and eligibility claims from the same packet and as-of boundary.",
    followUp: "Use Preflight source file and Source evidence and current plan; rejected or incomplete evidence cannot support a fresh claim.",
  },
  {
    name: "Historical replay and audit",
    purpose: "Reproduce a fictional historical book without presenting its prior result as current.",
    sources: "A complete historical configuration snapshot and its declared evidence packet.",
    uses: "The historical obligations from that same snapshot, with an explicit decision time and knowledge cutoff.",
    followUp: "Use Point-in-time replay or Replay case bundle, then run a fresh solve after loading inputs only.",
  },
  {
    name: "Why did the allocation change?",
    purpose: "Explain modeled flow changes after an explicit capacity, cost, eligibility, timing or demand shock.",
    sources: "A baseline funding set and a second book with named source-side changes only.",
    uses: "The same or explicitly changed obligations, with each policy and priority difference visible.",
    followUp: "Use Checked capacity explanation, the comparison export and fresh verified solves; do not infer causality from equal-cost alternatives.",
  },
  {
    name: "Multi-currency liquidity visibility",
    purpose: "Compare separate fictional currency books without implying FX conversion or cross-currency funding.",
    sources: "Create one configuration per currency with its own declared cash and funding lines.",
    uses: "Create one configuration per currency with its own prioritized obligations and eligibility rules.",
    followUp: "Compare the independent book results outside the solver. FX conversion, netting, hedging and cross-currency optimization need a separately approved model capability.",
  },
] as const;

export function WorkspaceTemplates({ open, onClose, onStart }: { open: boolean; onClose: () => void; onStart: (name: string, purpose: string) => void }) {
  return <Modal open={open} onClose={onClose} label="Workspace templates" className="max-h-[85vh] w-full max-w-4xl overflow-y-auto rounded-lg border border-term-border bg-term-panel text-term-text shadow-2xl">
    <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-term-border bg-term-panel px-4 py-3">
      <div><h2 className="text-base font-semibold">Workspace templates</h2><p className="mt-1 text-xs text-term-text-dim">Choose a funding-only workflow guide, then enter your own records. Starting a template creates an empty book; it never loads fictional data or grants eligibility.</p></div>
      <button type="button" onClick={onClose} className="term-btn" aria-label="Close workspace templates">Close</button>
    </div>
    <div className="grid gap-3 p-4 md:grid-cols-2">
      {workspaceTemplates.map(template => <section key={template.name} className="rounded-md border border-term-border bg-term-panel-2 p-4">
        <h3 className="text-sm font-semibold text-term-amber">{template.name}</h3>
        <p className="mt-1 text-xs text-term-text-dim">{template.purpose}</p>
        <dl className="mt-3 space-y-2 text-[11px] leading-relaxed"><div><dt className="font-semibold text-term-text">Sources</dt><dd className="text-term-text-dim">{template.sources}</dd></div><div><dt className="font-semibold text-term-text">Uses</dt><dd className="text-term-text-dim">{template.uses}</dd></div><div><dt className="font-semibold text-term-text">Next analysis</dt><dd className="text-term-text-dim">{template.followUp}</dd></div></dl>
        <button type="button" className="mt-4 rounded-md bg-term-amber px-3 py-2 text-xs font-semibold text-black hover:bg-[#ffa329]" onClick={() => onStart(template.name, template.purpose)}>Start {template.name}</button>
      </section>)}
    </div>
    <p className="border-t border-term-border px-4 py-3 text-[11px] text-term-text-dim">Explicitly allow each eligible source-to-use pair. One currency per solve. Amounts, rates and evidence must come from your records; no template grants eligibility or supplies market data. These guides exclude collateral and inventory optimization workflows.</p>
  </Modal>;
}
