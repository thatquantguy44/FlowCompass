import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { BookOpen, Printer } from "lucide-react";
import { Panel } from "@/components/ui/Panel";
import { GUIDE_DOCS, guideHref, guideModules, type GuideDoc } from "@/lib/moduleGuides";
import { MarkdownView } from "./MarkdownView";
import { useGuide } from "./useGuide";

function GuideHeader({ title, description }: { title: string; description: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return (
    <header className="flex flex-wrap items-baseline gap-2.5 border-b border-term-border bg-term-panel px-3 py-2">
      <span className="font-mono text-base font-bold text-term-amber">GUIDES</span>
      <h1 ref={heading} tabIndex={-1} className="min-w-0 break-words text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-term-amber">{title}</h1>
      <p className="text-2xs text-term-text-dim">{description}</p>
    </header>
  );
}

/** The standalone library retains the pinned guide layout with SXU as its only module. */
export function GuideLibrary() {
  return (
    <div className="flex min-h-full flex-col">
      <GuideHeader title="SXU guides" description="Help, FAQ and model documentation for Sources & Uses" />
      <div className="grid gap-2 p-2 sm:grid-cols-2 xl:grid-cols-3" data-testid="guide-library">
        {guideModules().map(module => (
          <Panel key={module.code} title={module.label} code={module.code} resizable={false}>
            <div className="space-y-2 p-3 text-xs">
              <p className="text-term-text-dim">{module.desc}</p>
              <div className="flex flex-wrap gap-2">
                {GUIDE_DOCS.map(item => <Link key={item.id} to={guideHref(module.code, item.id)} className="term-btn px-2 py-1 text-2xs">{item.label}</Link>)}
                <Link to={module.href} className="term-btn px-2 py-1 text-2xs">Open SXU</Link>
              </div>
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}

export function GuideReader({ doc }: { doc: GuideDoc }) {
  const [query, setQuery] = useState("");
  const guide = useGuide("SXU", doc, query);
  const { hash } = useLocation();
  const article = useRef<HTMLElement>(null);

  useEffect(() => {
    if (guide.loading || !hash) return;
    let id: string;
    try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
    article.current?.querySelector(`#${CSS.escape(id)}`)?.scrollIntoView({ block: "start" });
  }, [guide.loading, hash]);

  return (
    <div className="flex min-h-full flex-col">
      <GuideHeader title={guide.title || `SXU ${doc === "help" ? "help & FAQ" : "white paper"}`} description="Sources & Uses" />
      <div className="flex flex-wrap items-center gap-2 border-b border-term-border bg-term-panel px-3 py-2 print:hidden">
        <Link to="/guides" className="term-btn flex items-center gap-1 px-2 py-1 text-2xs"><BookOpen size={12} aria-hidden="true" /> All SXU guides</Link>
        <nav aria-label="Guide document" className="flex border border-term-border">
          {GUIDE_DOCS.map(item => <Link key={item.id} to={guideHref("SXU", item.id)} aria-current={doc === item.id ? "page" : undefined}
            className={`px-2.5 py-1 text-2xs ${doc === item.id ? "bg-term-amber-soft text-term-amber" : "text-term-text-dim"}`}>{item.label}</Link>)}
        </nav>
        <Link to="/sources-uses" className="term-btn px-2 py-1 text-2xs">Open SXU</Link>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} aria-label="Search this guide" placeholder="Search this guide…"
          className="min-w-0 basis-40 flex-1 border border-term-border bg-term-panel-2 px-2 py-1 text-xs" />
        <button type="button" className="term-btn flex items-center gap-1 px-2 py-1 text-2xs" onClick={() => window.print()}><Printer size={12} aria-hidden="true" /> Print / PDF</button>
      </div>
      <div className="grid flex-1 gap-2 p-2 lg:grid-cols-[14rem_1fr] print:block">
        <nav aria-label="Sections" className="hidden self-start border border-term-border bg-term-panel p-2 text-2xs lg:sticky lg:top-2 lg:block print:hidden">
          {guide.sections.map(section => <a key={section.id} href={`#${section.id}`} className="block truncate px-1 py-1 text-term-text-dim hover:text-term-amber">{section.title}</a>)}
        </nav>
        <article ref={article} className="min-w-0 break-words border border-term-border bg-term-panel px-4 py-3 print:border-0" data-testid="guide-article">
          {guide.loading && <p role="status" className="text-xs text-term-text-dim">Loading…</p>}
          {guide.error && <p role="alert" className="text-xs text-term-down">{guide.error}</p>}
          {!guide.loading && !guide.error && query && !guide.sections.length && <p role="status" className="text-xs text-term-text-dim">No section mentions “{query}”.</p>}
          <MarkdownView blocks={guide.blocks} />
        </article>
      </div>
    </div>
  );
}
