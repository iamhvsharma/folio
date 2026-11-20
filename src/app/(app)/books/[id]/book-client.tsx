"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, ChevronDown, LoaderCircle, Minus, Pencil, Play, Plus, Quote, Share2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FinishMoment } from "@/components/finish-moment";
import { Menu, Sheet, Stars } from "@/components/ui";
import { celebrate } from "@/lib/celebrate";
import { track } from "@/lib/analytics";
import { api } from "@/lib/client";
import type { ProgressResult } from "@/lib/progress";
import { SHELF_LABEL } from "@/lib/shelf";
import type { BookFormat, NoteKind, Shelf } from "@/db/schema";

const DOT: Record<Shelf, string> = { want: "bg-muted-foreground/50", reading: "bg-primary", finished: "bg-success" };

export function StatusMenu({ id, status, title }: { id: string; status: Shelf; title: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [finished, setFinished] = useState<{ progress: ProgressResult | null } | null>(null);

  async function move(next: Shelf) {
    try {
      const res = await api<{ progress: ProgressResult | null }>(`/api/library/${id}`, "PATCH", { status: next });
      if (next === "finished") track("book_finished");
      if (next === "finished") setFinished({ progress: res.progress });
      else toast.success(`Moved to ${SHELF_LABEL[next]}`);
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function remove() {
    try {
      await api(`/api/library/${id}`, "DELETE");
      toast.success(`Removed “${title}”`);
      router.push("/library");
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <>
      <Menu
        label="Change shelf"
        width="w-full"
        align="left"
        buttonClassName="btn btn-outline h-10 w-full justify-between"
        button={
          <>
            <span className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${DOT[status]}`} />
              {SHELF_LABEL[status]}
            </span>
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          </>
        }
      >
        {(close) => (
          <>
            {(["want", "reading", "finished"] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="menuitemradio"
                aria-checked={s === status}
                className="menu-item justify-between"
                onClick={() => {
                  close();
                  if (s !== status) move(s);
                }}
              >
                <span className="flex items-center gap-2.5">
                  <span className={`h-2 w-2 rounded-full ${DOT[s]}`} />
                  {SHELF_LABEL[s]}
                </span>
                {s === status && <Check className="h-3.5 w-3.5 text-primary" />}
              </button>
            ))}
            <div className="my-1 h-px bg-border" />
            <button
              type="button"
              role="menuitem"
              className="menu-item text-destructive"
              onClick={() => {
                close();
                setConfirm(true);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove from library
            </button>
          </>
        )}
      </Menu>
      <Sheet open={confirm} onClose={() => setConfirm(false)} labelledBy="remove-title">
        <h3 id="remove-title" className="font-serif text-[22px] leading-tight tracking-tight">
          Remove “{title}”?
        </h3>
        <p className="mt-2 text-[14px] text-muted-foreground">Its sessions, notes and quotes are deleted too. This can&apos;t be undone.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setConfirm(false)}>
            Keep it
          </button>
          <button type="button" className="btn bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={remove}>
            Remove
          </button>
        </div>
      </Sheet>
      <FinishMoment userBookId={id} open={!!finished} progress={finished?.progress} onClose={() => setFinished(null)} />
    </>
  );
}

export function RatingPicker({ id, rating }: { id: string; rating: number | null }) {
  const router = useRouter();
  const [value, setValue] = useState(rating);
  const [prev, setPrev] = useState(rating);
  if (rating !== prev) {
    setPrev(rating);
    setValue(rating);
  }
  return (
    <Stars
      value={value}
      onChange={async (v) => {
        const prev = value;
        setValue(v);
        try {
          await api(`/api/library/${id}`, "PATCH", { rating: v });
          router.refresh();
        } catch (e) {
          setValue(prev);
          toast.error((e as Error).message);
        }
      }}
    />
  );
}

const COPY: Record<BookFormat, { lead: string; of: (t: number | null) => string; left: (n: number) => string; log: string }> = {
  paper: { lead: "Page", of: (t) => (t ? `of ${t}` : ""), left: (n) => `${n} page${n === 1 ? "" : "s"} left`, log: "Page you're on now" },
  ebook: { lead: "At", of: () => "%", left: (n) => `${n}% to go`, log: "Percent read so far" },
  audio: { lead: "Listened", of: (t) => (t ? `of ${t} min` : "min"), left: (n) => `${n} min left`, log: "Minutes listened so far" },
};

export function ProgressCard({
  id,
  status,
  currentPage,
  total: pageCount,
  format,
  openLog,
}: {
  id: string;
  status: Shelf;
  currentPage: number;
  total: number | null;
  format: BookFormat;
  openLog: boolean;
}) {
  const copy = COPY[format];
  const router = useRouter();
  const [page, setPage] = useState(currentPage);
  const [logOpen, setLogOpen] = useState(openLog);
  const [finished, setFinished] = useState<{ progress: ProgressResult | null } | null>(null);
  const [prevPage, setPrevPage] = useState(currentPage);
  if (currentPage !== prevPage) {
    setPrevPage(currentPage);
    setPage(currentPage);
  }

  const max = pageCount ?? Math.max(currentPage * 2, 500);
  const pct = pageCount ? Math.round((page / pageCount) * 100) : null;

  async function save(next: number) {
    const clamped = Math.max(0, Math.min(max, Math.round(next) || 0));
    setPage(clamped);
    if (clamped === currentPage) return;
    try {
      await api(`/api/library/${id}`, "PATCH", { currentPage: clamped });
      router.refresh();
      if (pageCount && clamped >= pageCount && status !== "finished") {
        toast(format === "paper" ? "That's the last page!" : "That's the end!", {
          description: "Mark the book as finished?",
          action: {
            label: "Finished",
            onClick: () =>
              api<{ progress: ProgressResult | null }>(`/api/library/${id}`, "PATCH", { status: "finished" })
                .then((res) => {
                  track("book_finished");
                  setFinished({ progress: res.progress });
                  router.refresh();
                })
                .catch((e: Error) => toast.error(e.message)),
          },
        });
      }
    } catch (e) {
      setPage(currentPage);
      toast.error((e as Error).message);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-2 text-[15px]">
          {copy.lead}
          <label className="sr-only" htmlFor="page-input">
            {copy.log}
          </label>
          <span className="relative inline-flex items-center">
            <input
              id="page-input"
              type="number"
              inputMode="numeric"
              min={0}
              max={max}
              value={page}
              onChange={(e) => setPage(Number(e.target.value))}
              onBlur={(e) => save(Number(e.target.value))}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              className="h-10 w-[92px] rounded-md border border-input bg-background pl-3 pr-7 font-serif text-[24px] tabular focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            />
            <Pencil className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-muted-foreground" />
          </span>
          <span className="tabular">{copy.of(pageCount)}</span>
        </div>
        {pct !== null && format !== "ebook" && <p className="font-serif text-[30px] leading-none tabular">{pct}%</p>}
      </div>
      <input
        className="slider mt-4"
        type="range"
        min={0}
        max={max}
        value={page}
        aria-label={copy.log}
        style={{ "--p": `${(page / max) * 100}%` } as React.CSSProperties}
        onChange={(e) => setPage(Number(e.target.value))}
        onPointerUp={(e) => save(Number((e.target as HTMLInputElement).value))}
        onKeyUp={(e) => save(Number((e.target as HTMLInputElement).value))}
      />
      {pageCount && (
        <div className="mt-1 flex justify-end text-[12px] text-muted-foreground tabular">
          {pageCount - page > 0 ? copy.left(pageCount - page) : "All done"}
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        {status !== "finished" && (
          <Link href={`/session/${id}`} className="btn btn-primary">
            <Play className="h-3.5 w-3.5 fill-current" />
            Start session
          </Link>
        )}
        <button type="button" className="btn btn-secondary" onClick={() => setLogOpen(true)}>
          <Check className="h-4 w-4" />
          Log progress
        </button>
      </div>
      <LogSheet
        key={logOpen ? `open-${currentPage}` : "closed"} // fresh form state each time it opens
        open={logOpen}
        onClose={() => {
          setLogOpen(false);
          if (openLog) router.replace(`/books/${id}`, { scroll: false });
        }}
        userBookId={id}
        currentPage={currentPage}
        pageCount={pageCount}
        label={copy.log}
      />
      <FinishMoment userBookId={id} open={!!finished} progress={finished?.progress} onClose={() => setFinished(null)} />
    </>
  );
}

function LogSheet({
  open,
  onClose,
  userBookId,
  currentPage,
  pageCount,
  label,
}: {
  open: boolean;
  onClose: () => void;
  userBookId: string;
  currentPage: number;
  pageCount: number | null;
  label: string;
}) {
  const router = useRouter();
  const [page, setPage] = useState(currentPage);
  const [minutes, setMinutes] = useState(20);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api<{ streak: number; firstToday: boolean }>("/api/sessions", "POST", { userBookId, minutes, endPage: page });
      track("session_saved", { minutes, source: "log" });
      toast.success(r.firstToday ? `Logged. ${r.streak}-day streak 🔥` : "Progress logged");
      onClose();
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} labelledBy="log-title">
      <form onSubmit={submit}>
        <p className="label">Log progress</p>
        <h3 id="log-title" className="mt-1 font-serif text-[24px] leading-tight tracking-tight">
          Where did you get to?
        </h3>
        <label className="mt-4 block text-[13px] text-muted-foreground" htmlFor="log-page">
          {label}
          {pageCount ? ` (of ${pageCount})` : ""}
        </label>
        <div className="mt-1.5 flex items-center gap-2">
          <button type="button" className="btn btn-outline btn-icon" aria-label="One less" onClick={() => setPage((p) => Math.max(0, p - 1))}>
            <Minus className="h-4 w-4" />
          </button>
          <input
            id="log-page"
            className="input h-12 flex-1 text-center font-serif text-[26px] tabular"
            type="number"
            inputMode="numeric"
            min={0}
            max={pageCount ?? undefined}
            value={page}
            onChange={(e) => setPage(Number(e.target.value))}
            required
          />
          <button type="button" className="btn btn-outline btn-icon" aria-label="One more" onClick={() => setPage((p) => (pageCount ? Math.min(pageCount, p + 1) : p + 1))}>
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-4 text-[13px] text-muted-foreground">How long did you read?</p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {[10, 20, 30, 45, 60].map((m) => (
            <button key={m} type="button" className="chip h-8 px-3 text-[13px]" aria-pressed={minutes === m} onClick={() => setMinutes(m)}>
              {m} min
            </button>
          ))}
        </div>
        <div className="mt-5 flex flex-col gap-2">
          <button type="submit" className="btn btn-primary h-10" disabled={busy}>
            Save
          </button>
          <button type="button" className="btn btn-ghost h-9 text-muted-foreground" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Sheet>
  );
}

type NoteView = { id: string; kind: NoteKind; body: string; page: number | null; date: string };

export function NotesPanel({ userBookId, currentPage, notes }: { userBookId: string; currentPage: number; notes: NoteView[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<NoteKind>("quote");
  const [text, setText] = useState("");
  const [page, setPage] = useState<string>("");
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api<{ progress: ProgressResult | null }>("/api/notes", "POST", { userBookId, kind, body: text, page: page === "" ? null : Number(page) });
      setText("");
      setOpen(false);
      toast.success(kind === "quote" ? "Quote saved" : "Note saved");
      celebrate(res.progress);
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    try {
      await api(`/api/notes/${id}`, "DELETE");
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  return (
    <div className="min-w-0">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-serif text-[21px] tracking-tight">Notes &amp; quotes</h2>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            setPage(String(currentPage || ""));
            setOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>
      {notes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-input px-4 py-6 text-center text-[13.5px] text-muted-foreground">
          Save a line you loved, or a thought to come back to.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {notes.map((n) =>
            n.kind === "quote" ? (
              <figure key={n.id} className="group relative rounded-xl border border-border bg-card p-4">
                <Quote className="h-4 w-4 fill-primary/70 text-primary/70" />
                <blockquote className="mt-2 whitespace-pre-line font-serif text-[17px] italic leading-snug">“{n.body}”</blockquote>
                <figcaption className="mt-3 flex items-center justify-between text-[12px] text-muted-foreground">
                  <span className="tabular">{n.page != null ? `p. ${n.page}` : ""}</span>
                  <span>{n.date}</span>
                </figcaption>
                <NoteActions id={n.id} onDelete={() => remove(n.id)} />
              </figure>
            ) : (
              <div key={n.id} className="group relative rounded-xl border border-dashed border-input bg-background p-4">
                <p className="label">Note</p>
                <p className="mt-1.5 whitespace-pre-line text-[13.5px] leading-relaxed">{n.body}</p>
                <p className="mt-2 text-[12px] text-muted-foreground tabular">
                  {n.page != null ? `p. ${n.page} · ` : ""}
                  {n.date}
                </p>
                <NoteActions id={n.id} onDelete={() => remove(n.id)} />
              </div>
            ),
          )}
        </div>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} labelledBy="note-title" className="md:w-[28rem]">
        <form onSubmit={add}>
          <h3 id="note-title" className="font-serif text-[24px] leading-tight tracking-tight">
            {kind === "quote" ? "Save a quote" : "Write a note"}
          </h3>
          <div className="tabs mt-4" role="tablist">
            {(["quote", "note"] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={kind === k} className="tab" onClick={() => setKind(k)}>
                {k === "quote" ? "Quote" : "Note"}
              </button>
            ))}
          </div>
          <textarea
            className={`input mt-3 h-32 resize-none py-2 leading-relaxed ${kind === "quote" ? "font-serif text-[17px] italic" : ""}`}
            placeholder={kind === "quote" ? "Type or paste the passage…" : "What's on your mind?"}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={4000}
            required
            autoFocus
          />
          <label className="mt-3 flex items-center gap-2 text-[13px] text-muted-foreground">
            Page
            <input className="input h-8 w-24 tabular" type="number" inputMode="numeric" min={0} value={page} onChange={(e) => setPage(e.target.value)} />
          </label>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy || !text.trim()}>
              Save
            </button>
          </div>
        </form>
      </Sheet>
    </div>
  );
}

function NoteActions({ id, onDelete }: { id: string; onDelete: () => void }) {
  const [busy, setBusy] = useState(false);

  async function shareCard() {
    setBusy(true);
    try {
      const res = await fetch(`/api/notes/${id}/card`);
      if (!res.ok) throw new Error("Couldn't make the card");
      const file = new File([await res.blob()], "folio-quote.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] }).catch(() => {});
      } else {
        const url = URL.createObjectURL(file);
        const a = Object.assign(document.createElement("a"), { href: url, download: file.name });
        a.click();
        URL.revokeObjectURL(url);
        toast.success("Quote card downloaded");
      }
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const cls =
    "grid h-7 w-7 place-items-center rounded-md text-muted-foreground transition-opacity hover:bg-secondary focus-visible:opacity-100 group-hover:opacity-100 max-md:opacity-60 md:opacity-0";
  return (
    <div className="absolute right-2 top-2 flex gap-0.5">
      <button type="button" onClick={shareCard} disabled={busy} aria-label="Share as image" title="Share as image" className={`${cls} hover:text-foreground`}>
        {busy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Share2 className="h-3.5 w-3.5" />}
      </button>
      <button type="button" onClick={onDelete} aria-label="Delete" title="Delete" className={`${cls} hover:text-destructive`}>
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
