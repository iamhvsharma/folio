"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, LoaderCircle, Minus, Plus, Search, Upload } from "lucide-react";
import { toast } from "sonner";
import { Cover } from "@/components/cover";
import { track } from "@/lib/analytics";
import { api } from "@/lib/client";
import type { SearchBook } from "@/lib/openlibrary";

const PICKS = ["Atomic Habits", "Project Hail Mary", "The Midnight Library", "Sapiens", "Pride and Prejudice"];

export function Onboarding({ yearly: y0, daily: d0, signedIn }: { yearly: number; daily: number; signedIn: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [yearly, setYearly] = useState(y0);
  const [daily, setDaily] = useState(d0);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchBook[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    let stale = false;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await api<{ results: SearchBook[] }>(`/api/search?q=${encodeURIComponent(term)}`);
        if (!stale) setResults(data.results.slice(0, 5));
      } catch (e) {
        if (!stale) toast.error((e as Error).message);
      } finally {
        if (!stale) setLoading(false);
      }
    }, 300);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [q]);

  async function saveGoals() {
    setBusy(true);
    try {
      await api("/api/me", "PATCH", { yearlyBookGoal: yearly, dailyMinutesGoal: daily });
      setStep(2);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function finish(href = "/") {
    setBusy(true);
    try {
      await api("/api/me", "PATCH", { onboarded: true });
      track("onboarding_completed");
      router.push(href);
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  }

  async function start(b: SearchBook) {
    setBusy(true);
    try {
      const { id } = await api<{ id: string }>("/api/library", "POST", { ...b, status: "reading" });
      track("book_added", { status: "reading", source: "onboarding" });
      toast.success(`${b.title} is on your Reading shelf`);
      await finish(`/books/${id}`);
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="rise w-full max-w-md">
      <div className="mx-auto flex w-fit items-center gap-2.5">
        <span className="grid h-8 w-8 place-items-center rounded-md bg-primary font-serif text-[19px] italic leading-none text-primary-foreground">f</span>
        <span className="font-serif text-[22px] font-medium tracking-tight">Folio</span>
      </div>
      <div className="mt-6 flex justify-center gap-1.5" aria-label={`Step ${step} of 2`}>
        {[1, 2].map((n) => (
          <span key={n} className={`h-1.5 w-8 rounded-full ${n <= step ? "bg-primary" : "bg-muted"}`} />
        ))}
      </div>

      {step === 1 ? (
        <div className="card mt-6 p-6">
          <p className="label">Step 1 of 2</p>
          <h1 className="mt-1 font-serif text-[28px] leading-tight tracking-tight">Let&apos;s set a pace you&apos;ll keep</h1>
          <p className="mt-2 text-[14px] text-muted-foreground">You can change these any time in Settings.</p>

          <p className="label mt-6">Books this year</p>
          <div className="mt-3 flex items-center gap-3">
            <button type="button" className="btn btn-outline btn-icon rounded-full" aria-label="One fewer book" onClick={() => setYearly((v) => Math.max(1, v - 1))}>
              <Minus className="h-4 w-4" />
            </button>
            <output className="w-16 text-center font-serif text-[44px] leading-none tabular" aria-live="polite">
              {yearly}
            </output>
            <button type="button" className="btn btn-outline btn-icon rounded-full" aria-label="One more book" onClick={() => setYearly((v) => Math.min(365, v + 1))}>
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {[6, 12, 24, 52].map((v) => (
              <button key={v} type="button" className="chip h-8 px-3 text-[13px]" aria-pressed={yearly === v} onClick={() => setYearly(v)}>
                {v === 12 ? "12 · one a month" : v === 52 ? "52 · one a week" : v}
              </button>
            ))}
          </div>

          <p className="label mt-6">Minutes a day</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[10, 15, 20, 30, 45, 60].map((v) => (
              <button key={v} type="button" className="chip" aria-pressed={daily === v} onClick={() => setDaily(v)}>
                {v} min
              </button>
            ))}
          </div>
          <p className="mt-3 text-[12.5px] text-muted-foreground">
            {daily <= 15 ? "A great place to start: small enough to never skip." : daily >= 45 ? "Ambitious! Rest days in Settings keep your streak safe." : "A solid daily habit, about a chapter a day."}
          </p>

          <button type="button" className="btn btn-primary btn-lg mt-7 w-full" onClick={saveGoals} disabled={busy}>
            Continue
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="card mt-6 p-6">
          <p className="label">Step 2 of 2</p>
          <h1 className="mt-1 font-serif text-[28px] leading-tight tracking-tight">What are you reading now?</h1>
          <p className="mt-2 text-[14px] text-muted-foreground">Add one book and your first session is a tap away.</p>
          <div className="relative mt-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              className="input h-11 pl-10"
              placeholder="Title, author or ISBN"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                if (e.target.value.trim().length < 2) setResults(null);
              }}
              autoFocus
              aria-label="Search books"
            />
            {loading && <LoaderCircle className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
          </div>
          {results ? (
            results.length ? (
              <ul className="mt-3 divide-y divide-border">
                {results.map((r) => (
                  <li key={r.olKey} className="flex items-center gap-3 py-3">
                    <Cover title={r.title} authors={r.authors} coverUrl={r.coverUrl} className="w-9" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{r.title}</p>
                      <p className="truncate text-[12.5px] text-muted-foreground">{r.authors}</p>
                    </div>
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => start(r)}>
                      <BookOpen className="h-3.5 w-3.5" />
                      Start
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-[13.5px] text-muted-foreground">No matches. Try the author&apos;s name.</p>
            )
          ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              {PICKS.map((p) => (
                <button key={p} type="button" className="chip h-8 px-3 text-[12.5px]" onClick={() => setQ(p)}>
                  {p}
                </button>
              ))}
            </div>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            <button type="button" className="btn btn-ghost btn-sm -ml-3" onClick={() => finish("/import")} disabled={busy}>
              <Upload className="h-3.5 w-3.5" />
              Import from Goodreads
            </button>
            <button type="button" className="btn btn-ghost btn-sm text-muted-foreground" onClick={() => finish()} disabled={busy}>
              Skip for now
            </button>
          </div>
        </div>
      )}
      {!signedIn && (
        <p className="mt-5 text-center text-[13px] text-muted-foreground">
          Already use Folio?{" "}
          <Link href="/sign-in" className="text-primary hover:underline">
            Sign in
          </Link>
        </p>
      )}
    </div>
  );
}
