"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BookOpen, LoaderCircle, PartyPopper, Play } from "lucide-react";
import { toast } from "sonner";
import { Cover } from "@/components/cover";
import { Sheet, Stars } from "@/components/ui";
import { celebrate } from "@/lib/celebrate";
import { api } from "@/lib/client";
import type { ProgressResult } from "@/lib/progress";

type Summary = {
  title: string;
  authors: string;
  coverUrl: string | null;
  format: "paper" | "ebook" | "audio";
  startedAt: string | null;
  finishedAt: string | null;
  rating: number | null;
  review: string | null;
  minutes: number;
  sessions: number;
  units: number;
};

type WantItem = { id: string; title: string; authors: string; coverUrl: string | null };

/** Canvas confetti burst, written by hand (no deps). Skipped for prefers-reduced-motion. */
export function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = (canvas.width = window.innerWidth * dpr);
    const h = (canvas.height = window.innerHeight * dpr);
    const css = getComputedStyle(document.documentElement);
    const colors = ["--primary", "--streak", "--success", "--accent-foreground", "--ring"].map((v) => `hsl(${css.getPropertyValue(v).trim()})`);
    const pieces = Array.from({ length: 160 }, (_, i) => {
      const fromLeft = i % 2 === 0;
      return {
        x: fromLeft ? w * 0.1 : w * 0.9,
        y: h * 0.75,
        vx: (fromLeft ? 1 : -1) * (4 + Math.random() * 9) * dpr,
        vy: -(12 + Math.random() * 14) * dpr,
        size: (5 + Math.random() * 6) * dpr,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        color: colors[i % colors.length],
        shape: i % 3,
      };
    });
    let frame = 0;
    let raf = 0;
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of pieces) {
        p.vy += 0.42 * dpr;
        p.vx *= 0.985;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, 1 - frame / 170);
        ctx.fillStyle = p.color;
        if (p.shape === 0) ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        else if (p.shape === 1) {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 3, 0, Math.PI * 2);
          ctx.fill();
        } else ctx.fillRect(-p.size / 6, -p.size / 2, p.size / 3, p.size);
        ctx.restore();
      }
      if (++frame < 175) raf = requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-10 h-dvh w-screen" />;
}

function stats(s: Summary) {
  const start = s.startedAt ? new Date(s.startedAt) : null;
  const end = s.finishedAt ? new Date(s.finishedAt) : new Date();
  const days = start ? Math.max(1, Math.round((end.getTime() - start.getTime()) / 864e5) + 1) : null;
  const hours = s.minutes / 60;
  const pace =
    s.minutes > 0 && s.units > 0
      ? s.format === "paper"
        ? `${Math.round((s.units / s.minutes) * 60)} pages/hr`
        : s.format === "ebook"
          ? `${Math.round((s.units / s.minutes) * 60)}%/hr`
          : `${(s.units / s.minutes).toFixed(1)}× speed`
      : "–";
  return [
    { label: "Days", value: days ? String(days) : "–" },
    { label: "Hours", value: s.minutes ? (hours < 10 ? hours.toFixed(1) : String(Math.round(hours))) : "–" },
    { label: "Pace", value: pace },
  ];
}

/**
 * The "Finished!" celebration: confetti, rating + one-line review, per-book stats, and up to three
 * Want-to-read picks to start next. Mount it with `open`; it fetches what it needs when opened.
 */
export function FinishMoment({
  userBookId,
  open,
  onClose,
  progress,
}: {
  userBookId: string;
  open: boolean;
  /** Badges / quests / level-up from the request that finished the book; toasted when the moment opens. */
  progress?: ProgressResult | null;
  /** `startedNext` is true when the reader picked a next book (and is being navigated to it). */
  onClose: (startedNext?: boolean) => void;
}) {
  const router = useRouter();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [next, setNext] = useState<WantItem[] | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  const [review, setReview] = useState("");
  const [saving, setSaving] = useState(false);
  const [starting, setStarting] = useState<string | null>(null);

  useEffect(() => {
    if (open) celebrate(progress);
  }, [open, progress]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    Promise.all([
      api<Summary>(`/api/library/${userBookId}/summary`),
      api<{ items: WantItem[] }>("/api/library?status=want").catch(() => ({ items: [] })),
    ])
      .then(([s, w]) => {
        if (!alive) return;
        setSummary(s);
        setRating(s.rating);
        setReview(s.review ?? "");
        setNext(w.items.slice(0, 3));
      })
      .catch((e) => toast.error((e as Error).message));
    return () => {
      alive = false;
    };
  }, [open, userBookId]);

  async function saveAndClose() {
    if (summary && (rating !== summary.rating || review.trim() !== (summary.review ?? ""))) {
      setSaving(true);
      try {
        await api(`/api/library/${userBookId}`, "PATCH", { rating, review: review.trim() || null });
        toast.success("Saved to your finished shelf");
      } catch (e) {
        toast.error((e as Error).message);
        setSaving(false);
        return;
      }
      setSaving(false);
    }
    onClose();
    router.refresh();
  }

  async function startNext(id: string) {
    setStarting(id);
    try {
      if (summary && (rating !== summary.rating || review.trim() !== (summary.review ?? ""))) {
        await api(`/api/library/${userBookId}`, "PATCH", { rating, review: review.trim() || null });
      }
      await api(`/api/library/${id}`, "PATCH", { status: "reading" });
      onClose(true);
      router.push(`/books/${id}`);
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
      setStarting(null);
    }
  }

  return (
    <Sheet open={open} onClose={() => void saveAndClose()} labelledBy="finish-title" className="md:w-[30rem]">
      {open && <Confetti />}
      {!summary ? (
        <div className="grid h-64 place-items-center" aria-busy="true">
          <LoaderCircle className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="relative z-20 max-h-[80dvh] overflow-y-auto">
          <div className="flex items-center gap-4">
            <Cover title={summary.title} authors={summary.authors} coverUrl={summary.coverUrl} className="w-16" />
            <div className="min-w-0">
              <p className="label flex items-center gap-1.5 text-primary">
                <PartyPopper className="h-3.5 w-3.5" />
                Finished!
              </p>
              <h3 id="finish-title" className="mt-1 font-serif text-[24px] leading-tight tracking-tight">
                {summary.title}
              </h3>
              <p className="truncate text-[13px] text-muted-foreground">{summary.authors}</p>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-3 divide-x divide-border rounded-lg bg-muted py-3 text-center">
            {stats(summary).map((s) => (
              <div key={s.label} className="min-w-0 px-1">
                <dt className="text-[11.5px] text-muted-foreground">{s.label}</dt>
                <dd className="truncate font-serif text-[20px] tabular">{s.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-5">
            <p className="label">How was it?</p>
            <div className="mt-2">
              <Stars value={rating} onChange={setRating} size="h-7 w-7" />
            </div>
            <label className="sr-only" htmlFor="finish-review">
              One-line review
            </label>
            <textarea
              id="finish-review"
              className="input mt-3 h-20 resize-none py-2 leading-relaxed"
              placeholder="One line you'd tell a friend about it (optional)"
              maxLength={2000}
              value={review}
              onChange={(e) => setReview(e.target.value)}
            />
          </div>

          <div className="mt-5">
            <p className="label">What&apos;s next?</p>
            {next && next.length > 0 ? (
              <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
                {next.map((b) => (
                  <li key={b.id} className="flex items-center gap-3 px-3 py-2.5">
                    <Cover title={b.title} authors={b.authors} coverUrl={b.coverUrl} className="w-8" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-medium">{b.title}</p>
                      <p className="truncate text-[12px] text-muted-foreground">{b.authors}</p>
                    </div>
                    <button type="button" className="btn btn-secondary btn-sm shrink-0" disabled={starting !== null} onClick={() => startNext(b.id)}>
                      {starting === b.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3 w-3 fill-current" />}
                      Start reading
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <a href="/discover" className="mt-2 flex items-center gap-2 rounded-xl border border-dashed border-input px-3 py-3 text-[13.5px] text-muted-foreground hover:text-foreground">
                <BookOpen className="h-4 w-4" />
                Your Want to read shelf is empty. Find your next book.
              </a>
            )}
          </div>

          <button type="button" className="btn btn-primary mt-6 h-10 w-full" onClick={saveAndClose} disabled={saving}>
            {saving && <LoaderCircle className="h-4 w-4 animate-spin" />}
            Done
          </button>
        </div>
      )}
    </Sheet>
  );
}
