import { Modal } from "@/components/ui/Modal";

export const workspaceTemplates = [
  {
    name: "Daily funding allocation",
    purpose: "Match today's available cash and facilities to known obligations.",
    sources: "Firm cash, customer free credits, securities-lending cash, repo, CP and revolver lines; enter capacity, rate, haircut and legal entity for each.",
    uses: "CCP margin, liquidity buffer, inventory financing, prime margin lending and matched-book repo; enter amount, hard or soft policy and priority tier.",
    followUp: "Attach dated capacity and obligation evidence; compare a supplied current plan only when it is comparable.",
  },
  {
    name: "Repo refinancing",
    purpose: "Test which eligible sources can replace funding that matures or does not roll.",
    sources: "Current repo lines and replacement facilities, with lender, maturity, available capacity and haircut evidence.",
    uses: "Inventory and matched-book financing needs, with entity, asset class, amount and priority.",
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
] as const;

export function WorkspaceTemplates({ open, onClose, onStart }: { open: boolean; onClose: () => void; onStart: (name: string, purpose: string) => void }) {
  return <Modal open={open} onClose={onClose} label="Workspace templates" className="max-h-[85vh] w-full max-w-4xl overflow-y-auto rounded-lg border border-term-border bg-term-panel text-term-text shadow-2xl">
    <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-term-border bg-term-panel px-4 py-3">
      <div><h2 className="text-base font-semibold">Workspace templates</h2><p className="mt-1 text-xs text-term-text-dim">Choose a workflow guide, then enter your own funding records. Starting a template creates an empty book.</p></div>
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
    <p className="border-t border-term-border px-4 py-3 text-[11px] text-term-text-dim">Explicitly allow each eligible source-to-use pair. One currency per solve. Amounts, rates, haircuts and evidence must come from your records; no template grants eligibility or supplies market data.</p>
  </Modal>;
}
