"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CircleAlert, CircleCheck, FileUp, LoaderCircle, Quote, RotateCcw, StickyNote } from "lucide-react";
import { api } from "@/lib/client";
import { parseClippings, type KindleBook } from "@/lib/kindle";

type Item = KindleBook & { key: number; checked: boolean };
type Result = { title: string; userBookId: string; created: boolean; added: number; skipped: number };
type Phase = { kind: "pick" } | { kind: "preview" } | { kind: "importing"; done: number } | { kind: "done"; results: Result[]; failed: string | null };

const BATCH = 10; // books per request

export function KindleImporter() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "pick" });
  const [items, setItems] = useState<Item[]>([]);
  const [paste, setPaste] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  function load(text: string) {
    setError(null);
    const books = parseClippings(text);
    if (!books.length) return setError("No highlights or notes found. Is this the “My Clippings.txt” file from your Kindle's documents folder?");
    setItems(books.map((b, key) => ({ ...b, key, checked: true })));
    setPhase({ kind: "preview" });
  }

  async function readFile(file: File) {
    if (file.size > 30 * 1024 * 1024) return setError("That file is over 30 MB. Is it the right one?");
    load(await file.text());
  }

  const selected = items.filter((i) => i.checked);
  const count = (b: KindleBook, kind: "quote" | "note") => b.clips.filter((c) => c.kind === kind).length;
  const allChecked = items.length > 0 && selected.length === items.length;

  async function runImport() {
    const books = selected.map(({ title, authors, clips }) => ({ title, authors, clips: clips.map(({ kind, body, page }) => ({ kind, body, page })) }));
    const results: Result[] = [];
    setPhase({ kind: "importing", done: 0 });
    try {
      for (let i = 0; i < books.length; i += BATCH) {
        const r = await api<{ books: Result[] }>("/api/import/kindle", "POST", { books: books.slice(i, i + BATCH) });
        results.push(...r.books);
        setPhase({ kind: "importing", done: results.length });
      }
      setPhase({ kind: "done", results, failed: null });
    } catch (e) {
      setPhase({ kind: "done", results, failed: (e as Error).message });
    }
    router.refresh();
  }

  function reset() {
    setItems([]);
    setPaste("");
    setError(null);
    setPhase({ kind: "pick" });
    if (inputRef.current) inputRef.current.value = "";
  }

  if (phase.kind === "pick") {
    return (
      <div className="mt-6">
        <label
          htmlFor="kindle-file"
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const f = e.dataTransfer.files[0];
            if (f) readFile(f);
          }}
          className={`card flex cursor-pointer flex-col items-center px-6 py-10 text-center transition-colors ${dragging ? "border-primary bg-primary/5" : "hover:bg-secondary/40"}`}
        >
          <span className="grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
            <FileUp className="h-6 w-6" />
          </span>
          <span className="mt-4 font-serif text-[22px] tracking-tight">Choose My Clippings.txt</span>
          <span className="mt-1 text-[13.5px] text-muted-foreground">or drop it here</span>
          <input
            id="kindle-file"
            ref={inputRef}
            type="file"
            accept=".txt,text/plain"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) readFile(f);
            }}
          />
        </label>
        <div className="mt-4">
          <label htmlFor="kindle-paste" className="text-[13px] text-muted-foreground">
            Or paste the file&apos;s contents
          </label>
          <textarea
            id="kindle-paste"
            className="input mt-1.5 h-28 resize-y py-2 font-mono text-[12px]"
            placeholder={"Middlemarch (George Eliot)\n- Your Highlight on page 707 | Location 10835-10836 | Added on …\n\nWhat do we live for…\n=========="}
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
          />
          <div className="mt-2 flex justify-end">
            <button type="button" className="btn btn-secondary btn-sm" disabled={!paste.trim()} onClick={() => load(paste)}>
              Read pasted highlights
            </button>
          </div>
        </div>
        {error && (
          <p className="mt-3 flex items-center gap-2 text-[13.5px] text-destructive" role="alert">
            <CircleAlert className="h-4 w-4 shrink-0" />
            {error}
          </p>
        )}
        <div className="mt-6 rounded-xl border border-border p-4 text-[13.5px]">
          <p className="font-medium">Where to find it</p>
          <p className="mt-1 text-muted-foreground">
            Connect your Kindle to a computer with a USB cable, open the Kindle drive, then the <span className="font-mono text-[12.5px]">documents</span> folder. The file is{" "}
            <span className="font-mono text-[12.5px]">My Clippings.txt</span>.
          </p>
        </div>
      </div>
    );
  }

  if (phase.kind === "importing" || phase.kind === "done") {
    const total = selected.length;
    const done = phase.kind === "done" ? phase.results.length : phase.done;
    const quotes = phase.kind === "done" ? phase.results.reduce((s, r) => s + r.added, 0) : 0;
    const skipped = phase.kind === "done" ? phase.results.reduce((s, r) => s + r.skipped, 0) : 0;
    return (
      <div className="card mt-6 p-6" aria-live="polite">
        {phase.kind === "importing" ? (
          <>
            <p className="flex items-center gap-2 font-medium">
              <LoaderCircle className="h-4 w-4 animate-spin text-primary" />
              Saving highlights for {done} of {total} books…
            </p>
            <div className="bar mt-4 h-2">
              <span style={{ width: `${total ? Math.round((done / total) * 100) : 100}%` }} />
            </div>
          </>
        ) : (
          <>
            <p className="flex items-center gap-2 font-serif text-[24px] tracking-tight">
              {phase.failed ? <CircleAlert className="h-5 w-5 text-destructive" /> : <CircleCheck className="h-5 w-5 text-success" />}
              {quotes} highlight{quotes === 1 ? "" : "s"} saved
            </p>
            {phase.failed && <p className="mt-2 text-[13.5px] text-destructive">Stopped early: {phase.failed}</p>}
            {skipped > 0 && <p className="mt-1 text-muted-foreground">{skipped} were already saved, so they were skipped.</p>}
            <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
              {phase.results.map((r) => (
                <li key={r.userBookId} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13.5px]">
                  <Link href={`/books/${r.userBookId}`} className="min-w-0 truncate font-medium hover:underline">
                    {r.title}
                  </Link>
                  <span className="shrink-0 text-muted-foreground tabular">
                    +{r.added}
                    {r.created && <span className="badge badge-want ml-2">New · Want to read</span>}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/library" className="btn btn-primary">
                Open your library
              </Link>
              <button type="button" className="btn btn-ghost" onClick={reset}>
                Import another file
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  const totalQuotes = selected.reduce((s, b) => s + count(b, "quote"), 0);
  const totalNotes = selected.reduce((s, b) => s + count(b, "note"), 0);

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label">Kindle clippings</p>
          <p className="mt-1 font-serif text-[24px] tracking-tight">
            {selected.length} of {items.length} books selected
          </p>
          <p className="mt-1 text-[13px] text-muted-foreground tabular">
            {totalQuotes} highlight{totalQuotes === 1 ? "" : "s"} · {totalNotes} note{totalNotes === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost" onClick={reset}>
            <RotateCcw className="h-4 w-4" />
            Start over
          </button>
          <button type="button" className="btn btn-primary" onClick={runImport} disabled={selected.length === 0}>
            Import highlights
          </button>
        </div>
      </div>
      <p className="mt-3 text-[13px] text-muted-foreground">Books already in your library get the highlights attached. Others are added to “Want to read”.</p>

      <div className="mt-4 overflow-hidden rounded-xl border border-border bg-card">
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full text-left text-[13.5px]">
            <thead className="sticky top-0 z-10 bg-card shadow-[0_1px_0_hsl(var(--border))]">
              <tr className="label">
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={allChecked}
                    onChange={() => setItems((xs) => xs.map((x) => ({ ...x, checked: !allChecked })))}
                    className="h-4 w-4 accent-[hsl(var(--primary))]"
                  />
                </th>
                <th className="px-2 py-3 font-medium">Book</th>
                <th className="px-4 py-3 text-right font-medium">Clips</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((b) => (
                <tr key={b.key} className={b.checked ? "" : "opacity-50"}>
                  <td className="px-4 py-2.5 align-top">
                    <input
                      type="checkbox"
                      aria-label={`Import highlights from ${b.title}`}
                      checked={b.checked}
                      onChange={() => setItems((xs) => xs.map((x) => (x.key === b.key ? { ...x, checked: !x.checked } : x)))}
                      className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]"
                    />
                  </td>
                  <td className="max-w-0 px-2 py-2.5">
                    <p className="truncate font-medium">{b.title}</p>
                    <p className="truncate text-[12px] text-muted-foreground">{b.authors}</p>
                    <p className="mt-1 line-clamp-1 font-serif text-[13.5px] italic text-muted-foreground">“{b.clips[0].body}”</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right align-top text-[12.5px] tabular">
                    <span className="inline-flex items-center gap-1">
                      <Quote className="h-3 w-3 text-primary" />
                      {count(b, "quote")}
                    </span>
                    {count(b, "note") > 0 && (
                      <span className="ml-2 inline-flex items-center gap-1 text-muted-foreground">
                        <StickyNote className="h-3 w-3" />
                        {count(b, "note")}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
