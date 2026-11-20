import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BookOpen, Check, ChevronRight, Flame, Moon, Play, Search, Snowflake, TrendingDown, TrendingUp } from "lucide-react";
import { Cover } from "@/components/cover";
import { Ring } from "@/components/ring";
import { PageSkeleton } from "@/components/skeleton";
import { getOverview, getShelfCounts } from "@/lib/queries";
import { formatDay } from "@/lib/stats";
import { getUser } from "@/lib/user";
import { LevelCard } from "./level-card";
import { NudgeBanner } from "./nudge-banner";
import { PlanLine } from "./plan-line";

export default function TodayPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Today />
    </Suspense>
  );
}

function progressLine(b: { format: "paper" | "ebook" | "audio"; currentPage: number; progressTotal: number | null }) {
  const left = b.progressTotal ? b.progressTotal - b.currentPage : null;
  if (b.format === "ebook") return `${b.currentPage}% read`;
  if (b.format === "audio") return `${b.currentPage} min listened${left !== null ? ` · ${left} min left` : ""}`;
  return `Page ${b.currentPage}${b.progressTotal ? ` of ${b.progressTotal} · ${left} pages left` : ""}`;
}

function greeting(timeZone: string) {
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone }).format(new Date()));
  return hour < 5 ? "Reading late" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

async function Today() {
  const user = await getUser();
  if (!user.onboardedAt) {
    const c = await getShelfCounts(user.id);
    if (c.reading + c.want + c.finished === 0) redirect("/welcome");
  }
  const o = await getOverview(user);
  const next = o.reading[0];
  const left = Math.max(o.goals.daily - o.todayMinutes, 0);
  const pagesPerMinute = o.yearMinutes > 0 ? o.yearPages / o.yearMinutes : 0;

  const expected = (o.goals.yearly * o.dayOfYear) / o.daysInYear;
  const onPace = o.finishedThisYear >= Math.floor(expected);
  const toGo = Math.max(o.goals.yearly - o.finishedThisYear, 0);
  const daysLeft = o.daysInYear - o.dayOfYear;

  return (
    <div className="rise">
      <p className="text-[13px] text-muted-foreground">{formatDay(o.today, { weekday: "long", month: "long", day: "numeric" })}</p>
      <h1 className="mt-1 font-serif text-[30px] leading-tight tracking-tight md:text-[36px]">{greeting(user.timeZone)}</h1>
      <Suspense fallback={null}>
        <NudgeBanner user={user} readToday={o.readToday} />
      </Suspense>

      <div className="mt-7 grid gap-4 xl:grid-cols-3">
        {/* Daily goal */}
        <div className="card relative overflow-hidden p-5 md:p-6 xl:col-span-2">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <Ring value={o.todayMinutes / o.goals.daily} label={`${o.todayMinutes} of ${o.goals.daily} minutes read today`}>
              <div>
                <div className="font-serif text-[38px] leading-none tabular">{o.todayMinutes}</div>
                <div className="mt-1 text-[12px] text-muted-foreground">of {o.goals.daily} min</div>
              </div>
            </Ring>
            <div className="min-w-0 flex-1">
              <p className="label">Today&apos;s goal</p>
              <p className="mt-1.5 font-serif text-[24px] leading-snug tracking-tight">
                {left > 0 ? `${left} minute${left === 1 ? "" : "s"} to go.` : "Goal met. The rest is a bonus."}
              </p>
              {next ? (
                <p className="mt-1 text-muted-foreground">
                  Pick up <span className="text-foreground">{next.title}</span>
                  {next.format === "paper" ? ` at page ${next.currentPage}.` : next.format === "ebook" ? ` at ${next.currentPage}%.` : ` at minute ${next.currentPage}.`}
                  {left > 0 && pagesPerMinute > 0 && next.format === "paper" && ` That's about ${Math.max(1, Math.round(left * pagesPerMinute))} pages.`}
                </p>
              ) : (
                <p className="mt-1 text-muted-foreground">Choose a book to start your first session.</p>
              )}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {next ? (
                  <>
                    <Link href={`/session/${next.id}`} className="btn btn-primary btn-lg w-full sm:w-auto">
                      <Play className="h-4 w-4 fill-current" />
                      Start reading session
                    </Link>
                    <Link href={`/books/${next.id}?log=1`} className="btn btn-ghost">
                      Log pages instead
                    </Link>
                  </>
                ) : (
                  <Link href="/discover" className="btn btn-primary btn-lg w-full sm:w-auto">
                    <Search className="h-4 w-4" />
                    Find a book
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Streak */}
        <div className="card flame-glow p-5 md:p-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="label">Streak</p>
              <p className="mt-1.5 flex items-baseline gap-2">
                <span className="font-serif text-[40px] leading-none tabular">{o.streak}</span>
                <span className="text-muted-foreground">{o.streak === 1 ? "day" : "days"}</span>
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-streak/15 text-streak">
                <Flame className="h-6 w-6 fill-current" />
              </span>
              <span
                className="badge bg-sky-500/10 text-sky-700 dark:text-sky-300"
                title="Streak freezes cover a missed day. You earn one for every 7-day streak (up to 2)."
              >
                <Snowflake className="h-3 w-3" />
                {o.freezes}/{o.maxFreezes}
              </span>
            </div>
          </div>
          {o.freezeUsedNow.length > 0 && (
            <p className="mt-3 rounded-lg bg-sky-500/10 px-3 py-2 text-[12.5px] text-sky-800 dark:text-sky-200" role="status">
              <Snowflake className="mr-1 inline h-3 w-3" />
              A streak freeze covered {o.freezeUsedNow.map((d) => formatDay(d, { weekday: "long" })).join(" and ")}. Your streak is safe.
            </p>
          )}
          <p className="mt-2 text-[13px] text-muted-foreground">
            {o.readToday
              ? "You've read today. See you tomorrow."
              : o.streak > 0
                ? `Read today to make it ${o.streak + 1}.`
                : "Read for a minute today to start one."}
            {o.longest.length > 1 && ` Your best is ${o.longest.length}.`}
          </p>
          <ol className="mt-5 grid grid-cols-7 gap-1 text-center" aria-label="This week">
            {o.week.map((d) => {
              const isToday = d.day === o.today;
              const past = d.day < o.today;
              const letter = formatDay(d.day, { weekday: "narrow" });
              const pct = Math.min(100, (d.minutes / o.goals.daily) * 100);
              return (
                <li
                  key={d.day}
                  className="flex flex-col items-center gap-1.5"
                  aria-label={`${formatDay(d.day)}: ${d.minutes} minutes${d.rest ? ", rest day" : ""}${d.frozen ? ", covered by a freeze" : ""}`}
                >
                  <span className={`text-[11px] ${isToday ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{letter}</span>
                  {d.frozen && d.minutes === 0 ? (
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-300">
                      <Snowflake className="h-3.5 w-3.5" />
                    </span>
                  ) : d.rest && d.minutes === 0 && !isToday ? (
                    <span className="grid h-7 w-7 place-items-center rounded-full border border-dashed border-input text-muted-foreground">
                      <Moon className="h-3 w-3" />
                    </span>
                  ) : d.minutes > 0 && !isToday ? (
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-primary text-primary-foreground">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  ) : isToday ? (
                    <span
                      className="h-7 w-7 rounded-full p-[3px]"
                      style={{ background: `conic-gradient(hsl(var(--primary)) ${pct}%, hsl(var(--muted)) 0)` }}
                    >
                      <span className="grid h-full w-full place-items-center rounded-full bg-card">
                        {pct >= 100 && <Check className="h-3 w-3 text-primary" />}
                      </span>
                    </span>
                  ) : (
                    <span className={`h-7 w-7 rounded-full border ${past ? "border-input bg-muted" : "border-dashed border-input"}`} />
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        {/* Currently reading */}
        <div className="xl:col-span-2">
          <div className="mb-3 mt-4 flex items-center justify-between">
            <h2 className="font-serif text-[21px] tracking-tight">Currently reading</h2>
            <Link href="/library" className="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
              Library <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {o.reading.length === 0 ? (
            <div className="card grid place-items-center px-6 py-10 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
                <BookOpen className="h-6 w-6" />
              </span>
              <h3 className="mt-4 font-serif text-[22px] tracking-tight">Nothing on the go</h3>
              <p className="mt-2 max-w-xs text-muted-foreground">Add a book to “Reading now” and it shows up here, one tap from a session.</p>
              <Link href="/discover" className="btn btn-primary mt-5">
                <Search className="h-4 w-4" />
                Find a book
              </Link>
            </div>
          ) : (
            <div className="card divide-y divide-border">
              {o.reading.slice(0, 5).map((b) => {
                const pct = b.progressTotal ? Math.round((b.currentPage / b.progressTotal) * 100) : null;
                return (
                  <div key={b.id} className="group p-4 hover:bg-secondary/40">
                    <div className="flex items-center gap-4 md:gap-5">
                    <Link href={`/books/${b.id}`} className="flex min-w-0 flex-1 items-center gap-4 md:gap-5">
                      <Cover title={b.title} authors={b.authors} coverUrl={b.coverUrl} className="w-14 md:w-16" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-serif text-[18px] leading-tight">{b.title}</p>
                        <p className="truncate text-[13px] text-muted-foreground">{b.authors}</p>
                        {pct !== null && (
                          <div className="mt-3 flex items-center gap-3">
                            <div className="bar">
                              <span style={{ width: `${pct}%` }} />
                            </div>
                            <span className="shrink-0 text-[12px] font-medium tabular">{pct}%</span>
                          </div>
                        )}
                        <p className="mt-1.5 text-[12px] text-muted-foreground tabular">{progressLine(b)}</p>
                      </div>
                    </Link>
                    <Link href={`/session/${b.id}`} className="btn btn-secondary btn-icon shrink-0 rounded-full" aria-label={`Start a session with ${b.title}`}>
                      <Play className="h-3.5 w-3.5 fill-current" />
                    </Link>
                    </div>
                    {o.plan[b.id] && <PlanLine plan={o.plan[b.id]} />}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Yearly goal */}
        <div>
          <div className="mb-3 mt-4 flex items-center justify-between">
            <h2 className="font-serif text-[21px] tracking-tight">{o.year} goal</h2>
          </div>
          <Link href="/stats" className="card block p-5 transition-colors hover:bg-secondary/30">
            <p className="flex items-baseline gap-2">
              <span className="font-serif text-[40px] leading-none tabular">{o.finishedThisYear}</span>
              <span className="text-muted-foreground">of {o.goals.yearly} books</span>
            </p>
            <div className="mt-4 flex h-12 items-end gap-[3px]" aria-hidden="true">
              {Array.from({ length: Math.min(o.goals.yearly, 48) }, (_, i) => (
                <span
                  key={i}
                  className={`flex-1 rounded-[2px] ${i < o.finishedThisYear ? "bg-primary" : "bg-muted"}`}
                  style={{ height: `${62 + ((i * 37) % 38)}%`, opacity: i < o.finishedThisYear ? 0.55 + ((i * 13) % 45) / 100 : 1 }}
                />
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between gap-2 text-[13px]">
              {onPace ? (
                <span className="badge bg-success/12 text-success">
                  <TrendingUp className="h-3 w-3" />
                  On pace
                </span>
              ) : (
                <span className="badge bg-streak/12 text-streak">
                  <TrendingDown className="h-3 w-3" />
                  {Math.ceil(expected - o.finishedThisYear)} behind
                </span>
              )}
              <span className="text-muted-foreground tabular">
                {toGo === 0 ? "Goal reached 🎉" : `${toGo} to go · ${daysLeft} days left`}
              </span>
            </div>
          </Link>
          <Suspense fallback={<div className="mt-4 h-40 animate-pulse rounded-xl bg-muted" />}>
            <LevelCard />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
