import { useEffect, useState, type ReactNode } from "react";
import { PanelLeft, Search } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { CommandPalette } from "./CommandPalette";
import { LocalStatusBar, MarketTape } from "./LocalStatus";

/** Standalone adaptation of the pinned QuantMeridian terminal frame. */
export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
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

  function openDestination(href: string) {
    setPaletteOpen(false);
    // The page owns mode and edits; reopening SXU must leave both intact.
    if (href !== "/sources-uses" || pathname !== href) navigate(href);
  }

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing) return;
      const command = (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k";
      const moduleShortcut = event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey
        && (event.key === "1" || event.code === "Digit1");
      if (paletteOpen) {
        if (command) { event.preventDefault(); setPaletteOpen(false); }
        return;
      }
      // Guide, editor and phone drawers keep exclusive keyboard control.
      const modalOpen = Array.from(document.querySelectorAll('dialog[open], [role="dialog"]'))
        .some(element => element.getClientRects().length > 0);
      const target = event.target instanceof HTMLElement ? event.target : null;
      const typing = target?.isContentEditable || target?.closest('input, textarea, select, [role="textbox"], [role="combobox"]');
      if (modalOpen) {
        if (command || (!typing && (event.key === "/" || moduleShortcut))) event.preventDefault();
        return;
      }
      if (command || (event.key === "/" && !typing && !event.altKey && !event.metaKey && !event.ctrlKey)) {
        event.preventDefault();
        setPaletteOpen(true);
      } else if (moduleShortcut && !typing) {
        event.preventDefault();
        if (pathname !== "/sources-uses") navigate("/sources-uses");
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [paletteOpen, pathname, navigate]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-term-bg print:block print:h-auto print:overflow-visible">
      <MarketTape />
      <header className="flex h-9 shrink-0 items-center gap-2 border-b border-term-border bg-term-panel px-2 sm:gap-3 sm:px-3 print:hidden">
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
        <button type="button" aria-label="Open SXU command search" aria-keyshortcuts="Control+K Meta+K /" onClick={() => setPaletteOpen(true)}
          title="SXU commands (Ctrl/⌘+K or /)" className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center gap-2 text-term-text-dim hover:text-term-amber sm:w-56 sm:min-w-0 sm:shrink sm:justify-start sm:border sm:border-term-border sm:bg-term-panel-2 sm:px-2">
          <Search size={15} aria-hidden="true" className="shrink-0" /><span className="hidden min-w-0 flex-1 truncate text-left text-2xs sm:inline">Run SXU command…</span><span aria-hidden="true" className="hidden text-3xs xl:inline">⌘/Ctrl K</span>
        </button>
        <span className="shrink-0 border border-term-border bg-term-panel-2 px-2 py-0.5 font-mono text-3xs text-term-text-dim">LOCAL UAT</span>
      </header>
      <div className="flex min-h-0 flex-1 print:block">
        <Sidebar collapsed={collapsed} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
        <main id="workbench-content" className="min-w-0 flex-1 overflow-auto bg-term-bg print:overflow-visible">{children}</main>
      </div>
      <LocalStatusBar />
      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} onNavigate={openDestination} />}
    </div>
  );
}
