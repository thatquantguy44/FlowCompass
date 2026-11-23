/** Standalone capabilities: service verification stays with each real SXU solve. */
export function MarketTape() {
  return (
    <div className="flex h-6 shrink-0 items-center gap-3 border-b border-term-border bg-term-panel px-3 text-2xs print:hidden">
      <span className="shrink-0 font-semibold text-term-amber">MARKET TAPE</span>
      <span className="text-term-text-dim">Market feeds unavailable</span>
    </div>
  );
}

export function LocalStatusBar() {
  return (
    <footer className="flex h-6 shrink-0 items-center justify-between gap-3 border-t border-term-border bg-term-panel px-3 text-3xs text-term-text-dim print:hidden">
      <span title="Terminal market feeds and provider probes are not connected here.">FEEDS UNAVAILABLE</span>
      <span className="hidden sm:inline" title="Sources & Uses reports actual service failures and verifies each returned allocation.">SOLVER CHECKED ON SOLVE</span>
      <span title="The module's SIM switch controls its fictional examples; the shell does not change it.">LOCAL UAT · SXU</span>
    </footer>
  );
}
