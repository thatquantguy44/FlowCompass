import { useEffect, useState, type ReactNode } from "react";
import { PanelLeft } from "lucide-react";
import { useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";

/** Standalone adaptation of the pinned QuantMeridian terminal frame. */
export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktop, setDesktop] = useState(() => window.matchMedia("(min-width: 768px)").matches);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 768px)");
    function resize() {
      setDesktop(query.matches);
      if (query.matches) setMobileOpen(false);
    }
    query.addEventListener("change", resize);
    return () => query.removeEventListener("change", resize);
  }, []);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-term-bg">
      <div className="flex h-6 shrink-0 items-center gap-3 border-b border-term-border bg-term-panel px-3 text-2xs">
        <span className="shrink-0 font-semibold text-term-amber">MARKET TAPE</span>
        <span className="text-term-text-dim">Market feeds unavailable</span>
      </div>
      <header className="flex h-9 shrink-0 items-center gap-2 border-b border-term-border bg-term-panel px-2 sm:gap-3 sm:px-3">
        <button
          type="button"
          aria-label="Toggle module navigation"
          aria-controls={desktop ? "desktop-module-navigation" : "mobile-module-navigation"}
          aria-expanded={desktop ? !collapsed : mobileOpen}
          aria-haspopup={desktop ? undefined : "dialog"}
          onClick={() => desktop ? setCollapsed(value => !value) : setMobileOpen(value => !value)}
          className="flex h-8 w-8 shrink-0 items-center justify-center text-term-text-dim hover:text-term-amber"
        >
          <PanelLeft size={16} aria-hidden="true" />
        </button>
        <div className="flex min-w-0 items-center gap-2">
          <div aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center bg-term-amber font-mono text-xs font-bold text-black">F</div>
          <span className="truncate font-mono text-sm font-bold tracking-tight text-term-amber">FlowCompass</span>
        </div>
        {pathname === "/sources-uses" && (
          <div className="hidden items-center gap-1.5 border-l border-term-border pl-3 text-xs sm:flex">
            <span className="font-mono font-semibold text-term-amber">SXU</span>
            <span className="text-term-text-mute">/</span>
            <span className="text-term-text-dim">Sources &amp; Uses</span>
          </div>
        )}
        <span className="ml-auto shrink-0 border border-term-border bg-term-panel-2 px-2 py-0.5 font-mono text-3xs text-term-text-dim">LOCAL UAT</span>
      </header>
      <div className="flex min-h-0 flex-1">
        <Sidebar collapsed={collapsed} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
        <main id="workbench-content" className="min-w-0 flex-1 overflow-auto bg-term-bg">{children}</main>
      </div>
      <footer className="flex h-6 shrink-0 items-center justify-between gap-3 border-t border-term-border bg-term-panel px-3 text-3xs text-term-text-dim">
        <span>SXU ONLY</span>
        <span>Standalone workbench</span>
      </footer>
    </div>
  );
}
