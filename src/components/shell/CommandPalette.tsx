import { useState, type KeyboardEvent } from "react";
import { CornerDownLeft, Search, X } from "lucide-react";
import { Modal } from "@/components/ui/Modal";

const COMMANDS = [
  { id: "module", code: "SXU", label: "Sources & Uses", desc: "Funding allocation workbench · Alt+1", href: "/sources-uses", type: "MODULE" },
  { id: "help", code: "SXU HELP", label: "SXU help & FAQ", desc: "Read the workspace and simulation guide", href: "/guides/SXU/help", type: "GUIDE" },
  { id: "paper", code: "SXU PAPER", label: "SXU white paper", desc: "Read the model and business guide", href: "/guides/SXU/whitepaper", type: "GUIDE" },
  { id: "guides", code: "GUIDES", label: "Browse SXU guides", desc: "Local SXU documentation library", href: "/guides", type: "GUIDE" },
];

/** Local SXU commands, adapted from the pinned terminal palette. */
export function CommandPalette({ onClose, onNavigate }: { onClose: () => void; onNavigate: (href: string) => void }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const term = query.trim().toLowerCase();
  const results = COMMANDS.filter(command => `${command.code} ${command.label} ${command.desc}`.toLowerCase().includes(term));

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || !results.length) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setSelected(index => Math.max(0, Math.min(results.length - 1, index + (event.key === "ArrowDown" ? 1 : -1))));
    } else if (event.key === "Enter") {
      event.preventDefault();
      onNavigate(results[selected].href);
    }
  }

  return (
    <Modal open onClose={onClose} align="top" label="SXU command search" className="w-[640px] max-w-[92vw] border border-term-amber/50 bg-term-panel shadow-glow">
      <div className="flex items-center gap-2 border-b border-term-border px-3 py-2">
        <Search size={15} aria-hidden="true" className="shrink-0 text-term-amber" />
        <input
          type="search" role="combobox" aria-label="Search SXU commands"
          aria-expanded="true" aria-autocomplete="list" aria-controls="sxu-command-results"
          aria-activedescendant={results[selected] ? `sxu-command-${results[selected].id}` : undefined}
          value={query} onChange={event => { setQuery(event.target.value); setSelected(0); }} onKeyDown={onKeyDown}
          placeholder="Run an SXU command…" autoComplete="off"
          className="min-w-0 flex-1 bg-transparent font-mono text-sm text-term-text placeholder:text-term-text-dim"
        />
        <button type="button" onClick={onClose} aria-label="Close command search" className="flex h-8 w-8 shrink-0 items-center justify-center text-term-text-dim hover:text-term-amber"><X size={15} aria-hidden="true" /></button>
      </div>
      <div id="sxu-command-results" role="listbox" aria-label="SXU commands" className="max-h-[50vh] overflow-y-auto py-1">
        {results.map((command, index) => (
          <div
            key={command.id} id={`sxu-command-${command.id}`} role="option" aria-selected={index === selected}
            onMouseDown={event => event.preventDefault()}
            onMouseEnter={() => setSelected(index)} onClick={() => onNavigate(command.href)}
            className={`flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left ${index === selected ? "bg-term-amber-soft" : "hover:bg-term-panel-2"}`}
          >
            <span className="w-16 shrink-0 font-mono text-2xs font-semibold text-term-amber">{command.code}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-xs">{command.label}</span><span className="block truncate text-3xs text-term-text-dim">{command.desc}</span></span>
            <span className="hidden text-3xs text-term-text-dim sm:inline">{command.type}</span>
            {index === selected && <CornerDownLeft size={12} aria-hidden="true" className="shrink-0 text-term-amber" />}
          </div>
        ))}
      </div>
      {!results.length && <p role="status" className="px-3 py-4 text-center text-xs text-term-text-dim">No SXU commands match.</p>}
      <div className="border-t border-term-border px-3 py-2 text-3xs text-term-text-dim">↑ ↓ navigate · Enter open · Esc close</div>
    </Modal>
  );
}
