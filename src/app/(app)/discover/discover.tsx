"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronRight, LoaderCircle, PenLine, ScanBarcode, Search, SearchX, X } from "lucide-react";
import { api } from "@/lib/client";
import { READING_LISTS } from "@/lib/reading-lists";
import { ManualAddSheet } from "./manual-sheet";
import { ResultRow, type Result } from "./result-row";
import { ScanSheet } from "./scan-sheet";

export function Discover() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [results, setResults] = useState<Result[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // ⌘K / Ctrl+K focuses search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Debounced search, kept in the URL so back/refresh restore it.
  useEffect(() => {
    const term = q.trim();
    let stale = false; // ignore responses that arrive after the query changed
    const t = setTimeout(async () => {
      router.replace(term ? `/discover?q=${encodeURIComponent(term)}` : "/discover", { scroll: false });
      if (term.length < 2) {
        setResults(null);
        setError(null);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const data = await api<{ results: Result[] }>(`/api/search?q=${encodeURIComponent(term)}`);
        if (!stale) setResults(data.results);
      } catch (e) {
        if (!stale) setError((e as Error).message);
      } finally {
        if (!stale) setLoading(false);
      }
    }, 300);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [q, router]);

  const term = q.trim();

  return (
    <>
      <div className="relative mt-6">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus
          className="input h-14 rounded-xl pl-12 pr-24 text-[16px] shadow-card"
          placeholder="The Remains of the Day, Ursula K. Le Guin, 9780141439518…"
          aria-label="Search books"
          type="search"
          enterKeyHint="search"
        />
        <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-2">
          <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground sm:inline">⌘K</kbd>
          {q && (
            <button type="button" onClick={() => setQ("")} className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:bg-secondary" aria-label="Clear search">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setScanOpen(true)}>
          <ScanBarcode className="h-3.5 w-3.5" />
          Scan barcode
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setManualOpen(true)}>
          <PenLine className="h-3.5 w-3.5" />
          Add it by hand
        </button>
      </div>

      {loading && (
        <div className="mt-5" aria-busy="true">
          <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
            Searching the catalogs…
          </p>
          <div className="mt-2 divide-y divide-border">
            {[0.5, 0.66, 0.4, 0.55].map((w, i) => (
              <div key={i} className="flex animate-pulse items-center gap-4 py-4">
                <div className="h-[72px] w-12 rounded-[3px] bg-muted" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 rounded bg-muted" style={{ width: `${w * 100}%` }} />
                  <div className="h-3 w-1/3 rounded bg-muted" />
                </div>
                <div className="h-8 w-24 rounded-md bg-muted" />
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && error && (
        <div className="mt-10 grid place-items-center text-center">
          <p className="max-w-sm text-muted-foreground">{error}</p>
          <button type="button" className="btn btn-secondary btn-sm mt-4" onClick={() => setQ((v) => v + " ")}>
            Try again
          </button>
        </div>
      )}

      {!loading && !error && results && results.length === 0 && (
        <div className="grid place-items-center px-6 py-14 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
            <SearchX className="h-6 w-6" />
          </span>
          <h3 className="mt-4 font-serif text-[22px] tracking-tight">No books match “{term}”</h3>
          <p className="mt-2 max-w-xs text-muted-foreground">Check the spelling, try the author&apos;s last name, or paste the 13-digit ISBN from the back cover.</p>
          <button type="button" className="btn btn-secondary btn-sm mt-5" onClick={() => setManualOpen(true)}>
            <PenLine className="h-3.5 w-3.5" />
            Add it by hand
          </button>
        </div>
      )}

      {!loading && !error && results && results.length > 0 && (
        <>
          <p className="mt-5 text-[13px] text-muted-foreground tabular">Top results for “{term}”</p>
          <ul className="mt-2 divide-y divide-border">
            {results.map((r) => (
              <ResultRow key={r.olKey} r={r} />
            ))}
          </ul>
        </>
      )}

      {!term && (
        <div className="mt-8">
          <p className="label">Try</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {["Kazuo Ishiguro", "Middlemarch", "Atomic Habits", "Ursula K. Le Guin", "Project Hail Mary"].map((s) => (
              <button key={s} type="button" className="chip" onClick={() => setQ(s)}>
                {s}
              </button>
            ))}
          </div>

          <h2 className="mt-10 font-serif text-[21px] tracking-tight">Reading lists</h2>
          <p className="mt-0.5 text-[13.5px] text-muted-foreground">Hand-picked starting points.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {READING_LISTS.map((l) => (
              <Link key={l.slug} href={`/discover/lists/${l.slug}`} className="card group flex items-center gap-4 p-4 transition-colors hover:bg-secondary/40">
                <span className="flex h-16 shrink-0 items-end gap-[3px]" aria-hidden="true">
                  {[85, 100, 70].map((h, i) => (
                    <span key={i} className="w-3.5 rounded-[2px]" style={{ height: `${h}%`, background: `hsl(${l.hue + i * 14} 34% ${38 - i * 5}%)` }} />
                  ))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-serif text-[17px] leading-tight">{l.title}</span>
                  <span className="mt-0.5 block text-[12.5px] text-muted-foreground">
                    {l.books.length} books · {l.blurb}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </div>
      )}

      {scanOpen && <ScanSheet open onClose={() => setScanOpen(false)} />}
      {manualOpen && <ManualAddSheet open onClose={() => setManualOpen(false)} initialTitle={results?.length === 0 ? term : ""} />}
    </>
  );
}
