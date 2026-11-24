"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, ExternalLink, X } from "lucide-react";
import Link from "@/components/Link";
import { GUIDE_DOCS, guideHref, hasGuide, type GuideDoc } from "@/lib/moduleGuides";
import { MarkdownView } from "./MarkdownView";
import { useGuide } from "./useGuide";

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';

/** "Guide" button for a module page header. Renders nothing for modules without a guide. */
export function GuideButton({ code }: { code: string }) {
  const [open, setOpen] = useState(false);
  if (!hasGuide(code)) return null;
  return <>
    <button type="button" onClick={() => setOpen(true)} data-testid="open-guide"
      title="Help, FAQ and white paper for this module"
      className="term-btn flex items-center gap-1 px-2 py-0.5 text-3xs">
      <BookOpen size={11} /> Guide
    </button>
    {open && <GuideDrawer code={code} onClose={() => setOpen(false)} />}
  </>;
}

export function GuideDrawer({ code, onClose, initialDoc = "help" }: { code: string; onClose: () => void; initialDoc?: GuideDoc }) {
  const [doc, setDoc] = useState<GuideDoc>(initialDoc);
  const [query, setQuery] = useState("");
  const guide = useGuide(code, doc, query);
  const body = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const guideTabs = useRef<(HTMLButtonElement | null)[]>([]);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !panel.current) return;
      const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE))
        .filter(element => element.getClientRects().length > 0);
      if (!items.length) {
        event.preventDefault();
        panel.current.focus();
        return;
      }
      const first = items[0], last = items[items.length - 1];
      const active = document.activeElement;
      if (!panel.current.contains(active) || (event.shiftKey && active === first)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previousFocus?.focus();
    };
  }, []);

  const jump = (id: string) => body.current?.querySelector(`#${CSS.escape(id)}`)?.scrollIntoView({ block: "start" });
  const onGuideTabKey = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = GUIDE_DOCS.length;
    let next: number;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown": next = (index + 1) % count; break;
      case "ArrowLeft":
      case "ArrowUp": next = (index - 1 + count) % count; break;
      case "Home": next = 0; break;
      case "End": next = count - 1; break;
      default: return;
    }
    event.preventDefault();
    setDoc(GUIDE_DOCS[next].id);
    guideTabs.current[next]?.focus();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="presentation">
      <button type="button" aria-label="Close guide" className="absolute inset-0 bg-black/50" onClick={onClose} tabIndex={-1} />
      <section ref={panel} role="dialog" aria-modal="true" aria-label={`${code} guide`} tabIndex={-1} data-testid="guide-drawer"
        className="relative flex h-full w-full max-w-3xl flex-col border-l border-term-border bg-term-panel shadow-2xl">
        <header className="flex flex-wrap items-center gap-2 border-b border-term-border px-3 py-2">
          <span className="font-mono text-sm font-bold text-term-amber">{code}</span>
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-term-text">{guide.title || "Guide"}</h2>
          <Link href={guideHref(code, doc)} className="term-btn flex items-center gap-1 px-2 py-0.5 text-3xs" onClick={onClose}>
            <ExternalLink size={11} /> Full page
          </Link>
          <button ref={closeButton} type="button" onClick={onClose} className="term-btn px-1.5 py-0.5 text-3xs" aria-label="Close guide (Esc)"><X size={12} /></button>
        </header>
        <div className="flex flex-wrap items-center gap-2 border-b border-term-border px-3 py-2">
          <div role="tablist" aria-label="Guide document" className="flex overflow-hidden rounded-sm border border-term-border">
            {GUIDE_DOCS.map((item, index) => (
              <button key={item.id} ref={element => { guideTabs.current[index] = element; }} type="button" role="tab" id={`guide-tab-${item.id}`}
                aria-selected={doc === item.id} aria-controls="guide-content" tabIndex={doc === item.id ? 0 : -1}
                onClick={() => setDoc(item.id)} onKeyDown={event => onGuideTabKey(event, index)}
                className={`px-2.5 py-1 text-2xs ${doc === item.id ? "bg-term-amber/15 text-term-amber" : "text-term-text-dim"}`}>
                {item.label}
              </button>
            ))}
          </div>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search this guide…"
            aria-label="Search this guide" className="min-w-[10rem] flex-1 border border-term-border bg-term-panel-2 px-2 py-1 text-2xs text-term-text" />
        </div>
        {guide.allSections.length > 1 && !query && (
          <nav aria-label="Sections" className="flex flex-wrap gap-1 border-b border-term-border px-3 py-1.5">
            {guide.allSections.map((section) => (
              <button key={section.id} type="button" onClick={() => jump(section.id)} className="border border-term-border px-1.5 py-0.5 text-3xs text-term-text-dim hover:text-term-amber">
                {section.title}
              </button>
            ))}
          </nav>
        )}
        <div ref={body} id="guide-content" role="tabpanel" aria-labelledby={`guide-tab-${doc}`}
          className="min-h-0 flex-1 overflow-y-auto px-4 py-3" data-testid="guide-body">
          {guide.loading && <p className="text-xs text-term-text-dim">Loading…</p>}
          {guide.error && <p role="alert" className="text-xs text-term-down">{guide.error}</p>}
          {!guide.loading && query && guide.sections.length === 0 && <p className="text-xs text-term-text-dim">No section mentions “{query}”.</p>}
          <MarkdownView blocks={guide.blocks} />
        </div>
      </section>
    </div>
  );
}
