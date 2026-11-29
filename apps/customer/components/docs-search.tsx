"use client";
import { useEffect, useRef, useState } from "react";
import { Dialog } from "radix-ui";
import { ArrowUpRight, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { guides } from "@/lib/guides";

export function DocsSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const matches = guides.filter((guide) => [guide.title, guide.summary, ...guide.sections.map((section) => section.title)]
    .join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  function select(index: number) {
    const guide = matches[index];
    if (!guide) return;
    setOpen(false);
    router.push(`/docs/${guide.slug}`);
  }
  return <Dialog.Root open={open} onOpenChange={(value) => { setOpen(value); if (!value) { setQuery(""); setActive(0); } }}>
    <Dialog.Trigger asChild><button ref={trigger} className="search-trigger" aria-label="Search guides"><Search size={17} /><span>Search guides</span><kbd>Ctrl K</kbd></button></Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="search-dialog" onOpenAutoFocus={(event) => { event.preventDefault(); input.current?.focus(); }} onCloseAutoFocus={(event) => { event.preventDefault(); trigger.current?.focus(); }}>
        <div className="dialog-heading"><Dialog.Title>Search Ravfia guides</Dialog.Title><Dialog.Close className="icon-button" aria-label="Close search"><X size={19}/></Dialog.Close></div>
        <Dialog.Description className="muted">Find a guide by topic or customer task.</Dialog.Description>
        <input ref={input} aria-label="Find a guide" placeholder="Try checkout or payment status" value={query} role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="guide-results" aria-activedescendant={matches.length ? `guide-result-${active}` : undefined} onChange={(event) => { setQuery(event.target.value); setActive(0); }} onKeyDown={(event) => {
          if (event.key === "ArrowDown" && matches.length) { event.preventDefault(); setActive((index) => (index + 1) % matches.length); }
          if (event.key === "ArrowUp" && matches.length) { event.preventDefault(); setActive((index) => (index + matches.length - 1) % matches.length); }
          if (event.key === "Enter") { event.preventDefault(); select(active); }
        }} />
        <div role="listbox" id="guide-results" aria-label="Guide results" className="search-results">
          {matches.map((guide, index) => <button key={guide.slug} id={`guide-result-${index}`} role="option" aria-selected={index === active} tabIndex={-1} onClick={() => select(index)}><span><strong>{guide.title}</strong><small>{guide.summary}</small></span><ArrowUpRight size={16}/></button>)}
        </div>
        {!matches.length && <p role="status">No guides match your search.</p>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
