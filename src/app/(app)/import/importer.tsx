"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CircleAlert, CircleCheck, FileUp, LoaderCircle, RotateCcw } from "lucide-react";
import { api } from "@/lib/client";
import { parseCsv, toRecords } from "@/lib/csv";
import { SHELF_LABEL } from "@/lib/shelf";
import type { Shelf } from "@/db/schema";
import { detectSource, mapRecord, SOURCE_LABEL, type ImportRow, type Source } from "./mapping";

type Item = { key: number; row: ImportRow | null; error: string | null; checked: boolean };
type Phase = { kind: "pick" } | { kind: "preview" } | { kind: "importing"; done: number } | { kind: "done"; imported: number; failed: string | null };

const BATCH = 200;
const BADGE: Record<Shelf, string> = { reading: "badge-reading", want: "badge-want", finished: "badge-finished" };

export function Importer() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "pick" });
  const [items, setItems] = useState<Item[]>([]);
  const [source, setSource] = useState<Source | null>(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  async function readFile(file: File) {
    setError(null);
    if (file.size > 20 * 1024 * 1024) return setError("That file is over 20 MB. Is it the right export?");
    const rows = parseCsv(await file.text());
    const records = toRecords(rows);
    const src = detectSource(rows[0] ?? []);
    if (!src) return setError("This doesn't look like a book export: there's no “Title” column.");
    if (!records.length) return setError("The file has a header but no books.");
    setSource(src);
    setFileName(file.name);
    setItems(
      records.map((r, key) => {
        const m = mapRecord(r, src);
        return "error" in m ? { key, row: null, error: m.error, checked: false } : { key, row: m, error: null, checked: true };
      }),
    );
    setPhase({ kind: "preview" });
  }

  const valid = items.filter((i) => i.row);
  const selected = valid.filter((i) => i.checked);
  const counts = selected.reduce((c, i) => ({ ...c, [i.row!.status]: (c[i.row!.status] ?? 0) + 1 }), {} as Partial<Record<Shelf, number>>);
  const allChecked = valid.length > 0 && selected.length === valid.length;

  async function runImport() {
    const rows = selected.map((i) => i.row!);
    let done = 0;
    setPhase({ kind: "importing", done });
    try {
      for (let start = 0; start < rows.length; start += BATCH) {
        const r = await api<{ imported: number }>("/api/import", "POST", { rows: rows.slice(start, start + BATCH) });
        done += r.imported;
        setPhase({ kind: "importing", done });
      }
      setPhase({ kind: "done", imported: done, failed: null });
    } catch (e) {
      setPhase({ kind: "done", imported: done, failed: (e as Error).message });
    }
    router.refresh();
  }

  function reset() {
    setItems([]);
    setSource(null);
    setError(null);
    setPhase({ kind: "pick" });
    if (inputRef.current) inputRef.current.value = "";
  }

  if (phase.kind === "pick") {
    return (
      <div className="mt-7">
        <label
          htmlFor="csv-file"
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
          className={`card flex cursor-pointer flex-col items-center px-6 py-12 text-center transition-colors ${dragging ? "border-primary bg-primary/5" : "hover:bg-secondary/40"}`}
        >
          <span className="grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
            <FileUp className="h-6 w-6" />
          </span>
          <span className="mt-4 font-serif text-[22px] tracking-tight">Choose a CSV file</span>
          <span className="mt-1 text-[13.5px] text-muted-foreground">or drop it here</span>
          <input
            id="csv-file"
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) readFile(f);
            }}
          />
        </label>
        {error && (
          <p className="mt-3 flex items-center gap-2 text-[13.5px] text-destructive" role="alert">
            <CircleAlert className="h-4 w-4" />
            {error}
          </p>
        )}
        <div className="mt-6 grid gap-3 text-[13.5px] sm:grid-cols-2">
          <div className="rounded-xl border border-border p-4">
            <p className="font-medium">From Goodreads</p>
            <p className="mt-1 text-muted-foreground">My Books → Import and export → Export library. Shelves, ratings, pages and read dates come along.</p>
          </div>
          <div className="rounded-xl border border-border p-4">
            <p className="font-medium">From StoryGraph</p>
            <p className="mt-1 text-muted-foreground">Manage account → Export StoryGraph library. Status, format, star ratings and read dates come along.</p>
          </div>
        </div>
      </div>
    );
  }

  if (phase.kind === "importing" || phase.kind === "done") {
    const total = selected.length;
    const pct = total ? Math.round(((phase.kind === "done" ? phase.imported : phase.done) / total) * 100) : 100;
    return (
      <div className="card mt-7 p-6" aria-live="polite">
        {phase.kind === "importing" ? (
          <>
            <p className="flex items-center gap-2 font-medium">
              <LoaderCircle className="h-4 w-4 animate-spin text-primary" />
              Importing {phase.done} of {total} books…
            </p>
            <div className="bar mt-4 h-2">
              <span style={{ width: `${pct}%` }} />
            </div>
          </>
        ) : (
          <>
            <p className="flex items-center gap-2 font-serif text-[24px] tracking-tight">
              {phase.failed ? <CircleAlert className="h-5 w-5 text-destructive" /> : <CircleCheck className="h-5 w-5 text-success" />}
              {phase.failed ? `Imported ${phase.imported} of ${total} books` : `${phase.imported} books imported`}
            </p>
            {phase.failed && <p className="mt-2 text-[13.5px] text-destructive">Stopped early: {phase.failed}</p>}
            <p className="mt-2 text-muted-foreground">Books you already had were moved to their new shelf instead of being added twice.</p>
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

  return (
    <div className="mt-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label">{source && SOURCE_LABEL[source]} export · {fileName}</p>
          <p className="mt-1 font-serif text-[24px] tracking-tight">
            {selected.length} of {valid.length} books selected
          </p>
          <p className="mt-1 flex flex-wrap gap-1.5 text-[12.5px]">
            {(["reading", "want", "finished"] as const).map((s) =>
              counts[s] ? (
                <span key={s} className={`badge ${BADGE[s]}`}>
                  {counts[s]} {SHELF_LABEL[s]}
                </span>
              ) : null,
            )}
            {items.length > valid.length && <span className="badge bg-destructive/10 text-destructive">{items.length - valid.length} can&apos;t be imported</span>}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost" onClick={reset}>
            <RotateCcw className="h-4 w-4" />
            Start over
          </button>
          <button type="button" className="btn btn-primary" onClick={runImport} disabled={selected.length === 0}>
            Import {selected.length} {selected.length === 1 ? "book" : "books"}
          </button>
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-xl border border-border bg-card">
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full text-left text-[13.5px]">
            <thead className="sticky top-0 z-10 bg-card shadow-[0_1px_0_hsl(var(--border))]">
              <tr className="label">
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={allChecked}
                    onChange={() => setItems((xs) => xs.map((x) => (x.row ? { ...x, checked: !allChecked } : x)))}
                    className="h-4 w-4 accent-[hsl(var(--primary))]"
                  />
                </th>
                <th className="px-2 py-3 font-medium">Book</th>
                <th className="px-2 py-3 font-medium">Shelf</th>
                <th className="hidden px-4 py-3 font-medium sm:table-cell">Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((it) =>
                it.row ? (
                  <tr key={it.key} className={it.checked ? "" : "opacity-50"}>
                    <td className="px-4 py-2.5">
                      <input
                        type="checkbox"
                        aria-label={`Import ${it.row.title}`}
                        checked={it.checked}
                        onChange={() => setItems((xs) => xs.map((x) => (x.key === it.key ? { ...x, checked: !x.checked } : x)))}
                        className="h-4 w-4 accent-[hsl(var(--primary))]"
                      />
                    </td>
                    <td className="max-w-0 px-2 py-2.5">
                      <p className="truncate font-medium">{it.row.title}</p>
                      <p className="truncate text-[12px] text-muted-foreground">
                        {it.row.authors}
                        {it.row.isbn ? ` · ISBN ${it.row.isbn}` : ""}
                      </p>
                    </td>
                    <td className="px-2 py-2.5">
                      <span className={`badge whitespace-nowrap ${BADGE[it.row.status]}`}>{SHELF_LABEL[it.row.status]}</span>
                    </td>
                    <td className="hidden px-4 py-2.5 text-primary sm:table-cell" aria-label={it.row.rating ? `${it.row.rating} stars` : "No rating"}>
                      {it.row.rating ? "★".repeat(it.row.rating) : <span className="text-muted-foreground">–</span>}
                    </td>
                  </tr>
                ) : (
                  <tr key={it.key} className="bg-destructive/5">
                    <td className="px-4 py-2.5">
                      <CircleAlert className="h-4 w-4 text-destructive" />
                    </td>
                    <td colSpan={3} className="px-2 py-2.5 text-[12.5px] text-destructive">
                      Row {it.key + 2}: {it.error}, skipped
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
