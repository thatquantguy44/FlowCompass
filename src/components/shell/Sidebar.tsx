import { useEffect, useRef } from "react";
import { GitMerge, X } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import clsx from "clsx";

function ModuleLinks({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { pathname } = useLocation();
  return (
    <div className="min-h-0 flex-1 overflow-y-auto py-1">
      {!collapsed && <div className="px-3 pb-0.5 pt-2 text-3xs font-semibold uppercase tracking-widest text-term-text-dim">Optimization</div>}
      <NavLink
        to="/sources-uses"
        end
        aria-label="Sources & Uses"
        title="Sources & Uses — Matching & internalization engine"
        onClick={event => {
          // Reopening the current module must retain its workspace, scroll and mode hash.
          if (pathname === "/sources-uses" && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) event.preventDefault();
          onNavigate?.();
        }}
        className={({ isActive }) => clsx(
          "flex min-h-9 items-center gap-2.5 border-l-2 px-3 py-1.5 text-xs transition-colors",
          isActive ? "border-term-amber bg-term-amber-soft text-term-amber"
            : "border-transparent text-term-text-dim hover:bg-term-panel-2 hover:text-term-text",
        )}
      >
        <GitMerge size={15} aria-hidden="true" className="shrink-0" />
        {!collapsed && (
          <span className="flex min-w-0 flex-1 items-center justify-between gap-1">
            <span className="truncate">Sources &amp; Uses</span>
            <span className="font-mono text-3xs">SXU</span>
          </span>
        )}
      </NavLink>
    </div>
  );
}

/** Desktop rail plus a native modal drawer: hidden links stay out of the tab order. */
export function Sidebar({ collapsed, mobileOpen, onClose }: { collapsed: boolean; mobileOpen: boolean; onClose: () => void }) {
  const drawerRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const drawer = drawerRef.current;
    if (!drawer) return;
    if (mobileOpen) drawer.showModal();
    else drawer.close();
    return () => drawer.close();
  }, [mobileOpen]);

  return (
    <>
      <nav id="desktop-module-navigation" aria-label="Module navigation" className={clsx(
        "hidden shrink-0 flex-col border-r border-term-border bg-term-panel md:flex print:hidden",
        collapsed ? "w-12" : "w-52",
      )}>
        <ModuleLinks collapsed={collapsed} />
        {!collapsed && <div className="border-t border-term-border px-3 py-2 text-3xs text-term-text-dim">LOCAL UAT · SXU</div>}
      </nav>
      <dialog
        id="mobile-module-navigation"
        ref={drawerRef}
        aria-labelledby="module-navigation-title"
        onCancel={event => { event.preventDefault(); onClose(); }}
        onClose={onClose}
        onClick={event => { if (event.target === event.currentTarget) onClose(); }}
        onKeyDown={event => {
          if (event.key !== "Tab") return;
          const items = event.currentTarget.querySelectorAll<HTMLElement>("button, a[href]");
          const first = items[0], last = items[items.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }}
        className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none border-0 bg-black/60 p-0 text-term-text backdrop:bg-transparent print:hidden"
      >
        <div className="flex h-full w-52 flex-col border-r border-term-border bg-term-panel">
          <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-term-border px-3">
            <h2 id="module-navigation-title" className="text-xs font-semibold">Module navigation</h2>
            <button type="button" aria-label="Close module navigation" onClick={onClose} className="flex h-8 w-8 shrink-0 items-center justify-center text-term-text-dim hover:text-term-amber">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <nav aria-label="Module navigation" className="flex min-h-0 flex-1 flex-col">
            <ModuleLinks onNavigate={onClose} />
          </nav>
          <div className="border-t border-term-border px-3 py-2 text-3xs text-term-text-dim">LOCAL UAT · SXU</div>
        </div>
      </dialog>
    </>
  );
}
