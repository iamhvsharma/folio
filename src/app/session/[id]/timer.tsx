"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CircleCheck, Flame, Minus, Pause, Play, Plus, Square, X } from "lucide-react";
import { toast } from "sonner";
import { Cover } from "@/components/cover";
import { Ring } from "@/components/ring";
import { Sheet } from "@/components/ui";
import { api } from "@/lib/client";

type Book = { id: string; title: string; authors: string; coverUrl: string | null; currentPage: number; pageCount: number | null; format: "paper" | "ebook" | "audio" };
// Wall-clock based so a refresh, sleep or background tab never loses time. `target` (ms) = countdown mode.
type Clock = { startedAt: number; pausedTotal: number; pausedAt: number | null; target?: number | null; chimed?: boolean };

const COUNTDOWNS = [10, 20, 30, 45, 60];

/** A soft two-note chime via Web Audio — no asset needed. */
function chime() {
  try {
    const ctx = new AudioContext();
    [660, 880].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.type = "sine";
      const t = ctx.currentTime + i * 0.35;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.2, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 1.3);
    });
  } catch {}
}

const UNIT_COPY = {
  paper: { ask: "What page are you on now?", input: "Current page", got: "Pages", rate: "Pages/hr", from: "from p.", end: "You reached the last page." },
  ebook: { ask: "How far are you now (%)?", input: "Percent read", got: "Percent", rate: "%/hr", from: "from", end: "You reached the end." },
  audio: { ask: "Minutes listened so far?", input: "Minutes listened", got: "Minutes in", rate: "Speed", from: "from min", end: "You reached the end." },
};
type Result = { streak: number; firstToday: boolean; todayMinutes: number; goalMetNow: boolean; pagesRead: number; pagesLeft: number | null; reachedEnd: boolean };

const key = (id: string) => `folio-session-${id}`;

function load(id: string): Clock {
  try {
    const saved = JSON.parse(localStorage.getItem(key(id)) ?? "null") as Clock | null;
    if (saved && typeof saved.startedAt === "number") return saved;
  } catch {}
  return { startedAt: Date.now(), pausedTotal: 0, pausedAt: null };
}

function persist(id: string, c: Clock | null) {
  try {
    if (c) localStorage.setItem(key(id), JSON.stringify(c));
    else localStorage.removeItem(key(id));
  } catch {}
}

const elapsedMs = (c: Clock, now: number) => Math.max(0, (c.pausedAt ?? now) - c.startedAt - c.pausedTotal);

function fmt(ms: number) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${String(m).padStart(2, "0")}:${sec}`;
}

export function SessionTimer({ book, todayMinutes, dailyGoal }: { book: Book; todayMinutes: number; dailyGoal: number }) {
  const router = useRouter();
  const [clock, setClock] = useState<Clock | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [ending, setEnding] = useState(false);
  const [endPage, setEndPage] = useState(book.currentPage);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const copy = UNIT_COPY[book.format];

  useEffect(() => {
    const c = load(book.id);
    persist(book.id, c);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is browser-only; read after hydration
    setClock(c);
  }, [book.id]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  const update = useCallback(
    (fn: (c: Clock) => Clock) =>
      setClock((c) => {
        if (!c) return c;
        const next = fn(c);
        persist(book.id, next);
        return next;
      }),
    [book.id],
  );

  const paused = clock?.pausedAt != null;
  const togglePause = useCallback(
    () =>
      update((c) =>
        c.pausedAt == null ? { ...c, pausedAt: Date.now() } : { ...c, pausedTotal: c.pausedTotal + (Date.now() - c.pausedAt), pausedAt: null },
      ),
    [update],
  );

  const openEnd = useCallback(() => {
    update((c) => (c.pausedAt == null ? { ...c, pausedAt: Date.now() } : c));
    setEndPage(book.currentPage);
    setEnding(true);
  }, [update, book.currentPage]);

  const resume = () => {
    setEnding(false);
    togglePause();
  };

  useEffect(() => {
    const skip = (e: KeyboardEvent) => ending || result || (e.target as HTMLElement).closest("input, textarea, button, a");
    const onDown = (e: KeyboardEvent) => {
      if (skip(e) || e.code !== "Space") return;
      e.preventDefault();
      togglePause();
    };
    // Esc on keyup: opening the dialog on keydown lets the same keypress close it again.
    const onUp = (e: KeyboardEvent) => !skip(e) && e.key === "Escape" && openEnd();
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, [ending, result, togglePause, openEnd]);

  const ms = clock ? elapsedMs(clock, now) : 0;
  const minutes = Math.floor(ms / 60000);
  const goalMs = Math.max(dailyGoal - todayMinutes, 0) * 60000;
  const goalMet = ms >= goalMs;
  const target = clock?.target ?? null;
  const remaining = target ? target - ms : null;
  const timeUp = remaining !== null && remaining <= 0;
  const shown = remaining !== null && !timeUp ? remaining + 999 : ms; // countdown rounds up, like a kitchen timer

  // Chime once when a countdown runs out; the flag is also saved so a reload doesn't chime again.
  const chimedRef = useRef(false);
  useEffect(() => {
    if (timeUp && clock && !clock.chimed && !chimedRef.current) {
      chimedRef.current = true;
      chime();
      persist(book.id, { ...clock, chimed: true });
    }
  }, [timeUp, clock, book.id]);

  const setTarget = (min: number | null) => {
    chimedRef.current = false;
    update((c) => ({ ...c, target: min ? min * 60000 : null, chimed: false }));
  };

  useEffect(() => {
    document.title = clock ? `${fmt(shown)} · ${book.title}` : "Reading session · Folio";
  }, [clock, shown, book.title]);

  async function save() {
    setBusy(true);
    try {
      const r = await api<Result>("/api/sessions", "POST", { userBookId: book.id, minutes, endPage });
      persist(book.id, null);
      setClock(null);
      setEnding(false);
      if (r.firstToday || r.goalMetNow || r.reachedEnd) setResult(r);
      else {
        toast.success(`Saved: ${minutes} min${book.format === "paper" ? `, ${r.pagesRead} pages` : ""}`);
        router.push(`/books/${book.id}`);
        router.refresh();
      }
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function discard() {
    persist(book.id, null);
    setClock(null);
    setEnding(false);
    router.push(`/books/${book.id}`);
  }

  async function markFinished() {
    try {
      await api(`/api/library/${book.id}`, "PATCH", { status: "finished" });
      toast.success("Finished! Give it a rating?");
      router.push(`/books/${book.id}`);
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  if (result) {
    return (
      <div className="flame-glow grid min-h-dvh place-items-center bg-background px-6 py-10 text-center">
        <div className="rise max-w-sm">
          <div className="mx-auto w-fit">
            <Ring value={1} size={112} stroke={6} label="Day complete" color="hsl(var(--streak))">
              <Flame className="h-12 w-12 fill-streak text-streak" />
            </Ring>
          </div>
          <p className="mt-6 font-serif text-[56px] leading-none tracking-tight tabular">
            {result.streak} {result.streak === 1 ? "day" : "days"}
          </p>
          <p className="mt-3 font-serif text-[20px] italic">
            {result.reachedEnd ? copy.end : result.goalMetNow ? "Today's goal: done." : result.streak === 1 ? "Day one. The hardest one." : "Your streak keeps growing."}
          </p>
          <p className="mt-2 text-muted-foreground">
            {result.todayMinutes} minutes today, {result.pagesRead} pages of {book.title}.
            {result.pagesLeft ? ` ${result.pagesLeft} pages left.` : ""}
          </p>
          <div className="mt-8 flex flex-col items-center gap-2">
            {result.reachedEnd && (
              <button type="button" className="btn btn-primary btn-lg" onClick={markFinished}>
                <CircleCheck className="h-4 w-4" />
                Mark as finished
              </button>
            )}
            <Link href="/" className={`btn btn-lg ${result.reachedEnd ? "btn-ghost" : "btn-primary"}`} onClick={() => router.refresh()}>
              Done
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const pages = Math.max(endPage - book.currentPage, 0);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className="flex items-center justify-between gap-3 px-4 py-4 md:px-8">
        <Link href={`/books/${book.id}`} className="btn btn-ghost btn-sm text-muted-foreground" title="Leave — the timer keeps running">
          <X className="h-4 w-4" />
          Exit
        </Link>
        <div className="flex min-w-0 items-center gap-3">
          <Cover title={book.title} authors={book.authors} coverUrl={book.coverUrl} className="w-7" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium">{book.title}</p>
            <p className="truncate text-[11.5px] text-muted-foreground">
              {book.authors.split(",")[0]} · {copy.from} {book.currentPage}
              {book.format === "ebook" ? "%" : ""}
            </p>
          </div>
        </div>
        <span className={`badge hidden bg-success/12 text-success sm:inline-flex ${goalMet ? "" : "invisible"}`}>
          <CircleCheck className="h-3 w-3" />
          Goal met
        </span>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-4 pb-10 text-center">
        <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
          <span className="dot-live" data-paused={paused || undefined} />
          {paused ? "Paused" : timeUp ? "Time's up" : target ? `${target / 60000}-minute timer` : "Reading"}
          {clock && !target && ` · started ${new Date(clock.startedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`}
        </p>
        <p className="mt-3 font-serif text-[88px] font-normal leading-none tracking-[-0.03em] tabular sm:text-[132px] md:text-[168px]" aria-live="off">
          {clock ? fmt(shown) : "00:00"}
        </p>
        <p className="mt-4 max-w-sm text-muted-foreground">
          {timeUp
            ? `That's your ${target! / 60000} minutes. Keep going, or end the session.`
            : goalMs === 0
            ? "Today's goal is already done. Everything from here is extra."
            : goalMet
              ? `You passed today's ${dailyGoal} minutes. Everything from here is extra.`
              : `${Math.ceil((goalMs - ms) / 60000)} more minute${Math.ceil((goalMs - ms) / 60000) === 1 ? "" : "s"} to hit today's goal.`}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-1.5" role="radiogroup" aria-label="Timer mode">
          <button type="button" role="radio" aria-checked={!target} className="chip h-8 px-3 text-[12.5px]" onClick={() => setTarget(null)}>
            Count up
          </button>
          {COUNTDOWNS.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={target === m * 60000}
              className="chip h-8 px-3 text-[12.5px]"
              onClick={() => setTarget(m)}
            >
              {m} min
            </button>
          ))}
        </div>
        <div className="mt-7 flex items-center gap-4">
          <button
            type="button"
            onClick={togglePause}
            className="grid h-14 w-14 place-items-center rounded-full border border-input bg-card shadow-card hover:bg-secondary"
            aria-label={paused ? "Resume" : "Pause"}
          >
            {paused ? <Play className="h-5 w-5 fill-current" /> : <Pause className="h-5 w-5 fill-current" />}
          </button>
          <button type="button" onClick={openEnd} className="btn btn-primary btn-lg rounded-full px-7">
            <Square className="h-3.5 w-3.5 fill-current" />
            End session
          </button>
        </div>
        <p className="mt-6 hidden text-[12px] text-muted-foreground sm:block">
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5">Space</kbd> pause · <kbd className="rounded border border-border bg-muted px-1.5 py-0.5">Esc</kbd> end
        </p>
      </div>

      <Sheet open={ending} onClose={resume} labelledBy="end-title">
        <p className="label">Session complete</p>
        <h3 id="end-title" className="mt-1 font-serif text-[24px] leading-tight tracking-tight">
          {copy.ask}
        </h3>
        <div className="mt-4 flex items-center gap-2">
          <button type="button" className="btn btn-outline btn-icon" aria-label="One less" onClick={() => setEndPage((p) => Math.max(0, p - 1))}>
            <Minus className="h-4 w-4" />
          </button>
          <input
            className="input h-12 flex-1 text-center font-serif text-[26px] tabular"
            type="number"
            inputMode="numeric"
            min={0}
            max={book.pageCount ?? undefined}
            value={endPage}
            onChange={(e) => setEndPage(Math.max(0, Number(e.target.value) || 0))}
            aria-label={copy.input}
            autoFocus
          />
          <button
            type="button"
            className="btn btn-outline btn-icon"
            aria-label="One more"
            onClick={() => setEndPage((p) => (book.pageCount ? Math.min(book.pageCount, p + 1) : p + 1))}
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <dl className="mt-4 grid grid-cols-3 divide-x divide-border rounded-lg bg-muted py-3 text-center">
          <div>
            <dt className="text-[11.5px] text-muted-foreground">Minutes</dt>
            <dd className="font-serif text-[22px] tabular">{minutes}</dd>
          </div>
          <div>
            <dt className="text-[11.5px] text-muted-foreground">{copy.got}</dt>
            <dd className="font-serif text-[22px] tabular">{pages}</dd>
          </div>
          <div>
            <dt className="text-[11.5px] text-muted-foreground">{copy.rate}</dt>
            <dd className="font-serif text-[22px] tabular">
              {minutes <= 0 ? "–" : book.format === "audio" ? `${(pages / minutes).toFixed(1)}×` : Math.round((pages / minutes) * 60)}
            </dd>
          </div>
        </dl>
        {minutes < 1 && <p className="mt-3 text-[13px] text-muted-foreground">Sessions under a minute aren&apos;t saved. Keep going a little longer?</p>}
        <div className="mt-5 flex flex-col gap-2">
          <button type="button" className="btn btn-primary h-10" onClick={save} disabled={busy || minutes < 1}>
            Save session
          </button>
          <button type="button" className="btn btn-secondary h-9" onClick={resume}>
            Keep reading
          </button>
          <button type="button" className="btn btn-ghost h-9 text-muted-foreground" onClick={discard}>
            Discard session
          </button>
        </div>
      </Sheet>
    </div>
  );
}
