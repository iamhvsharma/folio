import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Award, ChevronRight, Flame, Sparkles } from "lucide-react";
import { PageSkeleton } from "@/components/skeleton";
import { BUCKET_LABEL, getInsights } from "@/lib/insights";
import { getOverview } from "@/lib/queries";
import { formatDay, formatMinutes, heatLevel } from "@/lib/stats";
import { getUser } from "@/lib/user";

export const metadata: Metadata = { title: "Stats" };

export default function StatsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Stats />
    </Suspense>
  );
}

const n = (v: number) => v.toLocaleString("en-US");

async function Stats() {
  const user = await getUser();
  const [o, insights] = await Promise.all([getOverview(user), getInsights(user)]);
  const expected = (o.goals.yearly * o.dayOfYear) / o.daysInYear;
  const pct = Math.min(100, (o.finishedThisYear / o.goals.yearly) * 100);
  const evenPct = Math.min(100, (o.dayOfYear / o.daysInYear) * 100);
  const toGo = Math.max(o.goals.yearly - o.finishedThisYear, 0);
  const weeksLeft = Math.max(1, Math.round((o.daysInYear - o.dayOfYear) / 7));
  const hours = Math.round(o.yearMinutes / 60);
  const pace = o.yearMinutes > 0 ? Math.round((o.yearPages / o.yearMinutes) * 60) : 0;
  const readDays = o.heatmap.filter((d) => !d.future && d.minutes > 0).length;
  const pastDays = o.heatmap.filter((d) => !d.future).length;
  const maxWeek = Math.max(1, ...o.weeks.map((w) => w.pages));
  const avgWeek = Math.round(o.weeks.reduce((s, w) => s + w.pages, 0) / o.weeks.length);
  const best = o.weeks.reduce((a, b) => (b.pages > a.pages ? b : a), o.weeks[0]);

  // Month labels above the first heatmap column of each month.
  const months: { col: number; label: string }[] = [];
  for (let col = 0; col < 26; col++) {
    const d = o.heatmap[col * 7].day;
    const label = formatDay(d, { month: "short" });
    if (col === 0 || label !== formatDay(o.heatmap[(col - 1) * 7].day, { month: "short" })) months.push({ col, label });
  }
  if (months.length > 1 && months[1].col - months[0].col < 3) months.shift(); // partial first month would overlap

  return (
    <div className="rise">
      <h1 className="font-serif text-[30px] tracking-tight md:text-[36px]">Your reading in {o.year}</h1>

      {o.yearMinutes + o.finishedThisYear > 0 && (
        <Link href="/wrapped" className="card mt-5 flex items-center gap-4 p-4 transition-colors hover:bg-secondary/30 md:p-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
            <Sparkles className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-serif text-[19px] leading-tight">Your {o.year} in review</span>
            <span className="block text-[13px] text-muted-foreground">Your year as a story, with cards you can share.</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
        </Link>
      )}

      <Link href="/achievements" className={`card flex ${o.yearMinutes + o.finishedThisYear > 0 ? "mt-3" : "mt-5"} items-center gap-4 p-4 transition-colors hover:bg-secondary/30 md:p-5`}>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          <Award className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-serif text-[19px] leading-tight">Achievements</span>
          <span className="block text-[13px] text-muted-foreground">Your level, badges and this week&apos;s quests.</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
      </Link>

      <div className="mt-7 grid gap-4 xl:grid-cols-3">
        <div className="card p-5 md:p-6">
          <p className="label">Yearly goal</p>
          <p className="mt-2 flex items-baseline gap-2">
            <span className="font-serif text-[52px] leading-none tabular">{o.finishedThisYear}</span>
            <span className="text-muted-foreground">of {o.goals.yearly} books</span>
          </p>
          <div className="relative mt-5">
            <div className="bar h-2.5">
              <span style={{ width: `${pct}%` }} />
            </div>
            <span className="absolute -top-1 h-[18px] w-[2px] rounded bg-foreground/60" style={{ left: `${evenPct}%` }} title="Where you'd be on an even pace" />
          </div>
          <div className="mt-2 flex justify-between text-[12px] text-muted-foreground tabular">
            <span>{Math.round(pct)}%</span>
            <span>Even pace today: {expected.toFixed(1)}</span>
          </div>
          <p className="mt-4 text-[13.5px]">
            {toGo === 0
              ? "Goal reached. Everything else this year is a bonus."
              : `${toGo} more by Dec 31. That's about ${(toGo / weeksLeft).toFixed(1)} a week.`}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-3 xl:col-span-2">
          <Tile label="Books finished" value={n(o.finishedThisYear)} note={`in ${o.year}`} />
          <Tile label="Pages read" value={n(o.yearPages)} note={`${Math.round(o.yearPages / o.activeDays)} a day`} />
          <Tile label="Hours read" value={n(hours)} note={`${Math.round(o.yearMinutes / o.activeDays)} min a day`} />
          <Tile label="Average pace" value={pace ? n(pace) : "–"} unit="pages/hr" note="Across all sessions" />
          <Tile
            label="Current streak"
            value={n(o.streak)}
            unit="days"
            note={
              <span className={`flex items-center gap-1 ${o.streak ? "text-streak" : ""}`}>
                <Flame className="h-3 w-3 fill-current" />
                {o.readToday ? "Active" : o.streak ? "Read today to keep it" : "Start one today"}
              </span>
            }
          />
          <Tile
            label="Longest streak"
            value={n(o.longest.length)}
            unit="days"
            note={o.longest.start && o.longest.end
                ? o.longest.start === o.longest.end
                  ? formatDay(o.longest.start, { month: "short", day: "numeric" })
                  : `${formatDay(o.longest.start, { month: "short", day: "numeric" })} – ${formatDay(o.longest.end, { month: "short", day: "numeric" })}`
                : "Your record starts here"}
          />
        </div>
      </div>

      <div className="card mt-4 p-5 md:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-[21px] tracking-tight">Reading days</h2>
            <p className="text-[13px] text-muted-foreground tabular">
              Minutes read per day, last 26 weeks · {readDays} of {pastDays} days
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
            Less
            <span className="heat" style={{ gridTemplateRows: "12px" }}>
              {[0, 1, 2, 3, 4].map((l) => (
                <i key={l} data-l={l || undefined} />
              ))}
            </span>
            More
          </div>
        </div>
        <div className="scroll-x mt-5 pb-1">
          <div className="flex w-max gap-2">
            <div className="grid gap-[3px] pt-[18px] text-[10px] leading-[12px] text-muted-foreground" style={{ gridTemplateRows: "repeat(7, 12px)" }}>
              <span />
              <span>Tue</span>
              <span />
              <span>Thu</span>
              <span />
              <span>Sat</span>
              <span />
            </div>
            <div>
              <div className="relative h-[14px] text-[10.5px] text-muted-foreground">
                {months.map((m) => (
                  <span key={m.col} className="absolute" style={{ left: m.col * 15 }}>
                    {m.label}
                  </span>
                ))}
              </div>
              <div className="heat mt-1" role="img" aria-label={`Heatmap of daily reading minutes, ${readDays} reading days in the last 26 weeks`}>
                {o.heatmap.map((d) => (
                  <i
                    key={d.day}
                    data-l={heatLevel(d.minutes) || undefined}
                    data-today={d.day === o.today || undefined}
                    data-future={d.future || undefined}
                    title={`${formatDay(d.day)}: ${d.minutes} min`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
        <p className="mt-3 text-[12px] text-muted-foreground">0 · 1–15 · 16–30 · 31–60 · 60+ minutes. Outlined square is today.</p>
      </div>

      <div className="card mt-4 p-5 md:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-[21px] tracking-tight">Pages per week</h2>
            <p className="text-[13px] text-muted-foreground tabular">Last 12 weeks · average {n(avgWeek)}</p>
          </div>
          {best.pages > 0 && (
            <span className="text-[12px] text-muted-foreground tabular">
              Best week: {formatDay(best.start, { month: "short", day: "numeric" })}, {n(best.pages)} pages
            </span>
          )}
        </div>
        <div className="mt-6 flex h-44 items-end gap-2 md:gap-3" role="img" aria-label="Bar chart of pages read per week">
          {o.weeks.map((w, i) => {
            const current = i === o.weeks.length - 1;
            return (
              <div key={w.start} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                <span className="text-[10.5px] text-muted-foreground tabular">{w.pages || ""}</span>
                <div
                  className={`w-full rounded-t-[4px] ${current ? "bg-primary" : "bg-primary/35"}`}
                  style={{ height: `${Math.max(w.pages ? 4 : 1, (w.pages / maxWeek) * 100)}%` }}
                  title={`Week of ${formatDay(w.start, { month: "short", day: "numeric" })}: ${w.pages} pages`}
                />
                <span className={`truncate text-[10.5px] tabular ${current ? "font-medium text-foreground" : "text-muted-foreground"}`}>
                  {formatDay(w.start, { month: "numeric", day: "numeric" })}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {insights && <Insights data={insights} />}
    </div>
  );
}

type InsightsData = NonNullable<Awaited<ReturnType<typeof getInsights>>>;

function Insights({ data: d }: { data: InsightsData }) {
  const bucketMax = Math.max(1, ...Object.values(d.byBucket));
  const formatTotal = Math.max(1, d.byFormat.paper + d.byFormat.ebook + d.byFormat.audio);
  const formats = (["paper", "ebook", "audio"] as const)
    .map((f) => ({ f, label: { paper: "Print", ebook: "E-book", audio: "Audio" }[f], pct: Math.round((d.byFormat[f] / formatTotal) * 100) }))
    .filter((x) => x.pct > 0);
  const { weekdayPerDay, weekendPerDay } = d.weekdayVsWeekend;
  const paceNote =
    d.pace.change === null
      ? "Last 4 weeks"
      : d.pace.change === 0
        ? "Same as the 4 weeks before"
        : `${d.pace.change > 0 ? "Up" : "Down"} ${Math.abs(d.pace.change)}% on the 4 weeks before`;

  return (
    <div className="card mt-4 p-5 md:p-6">
      <h2 className="font-serif text-[21px] tracking-tight">Insights</h2>
      <p className="text-[13px] text-muted-foreground tabular">From all {n(d.sessions)} sessions, {formatMinutes(d.totalMinutes)} in total</p>
      <div className="mt-5 grid gap-6 md:grid-cols-2">
        <div>
          <p className="label">Best time to read</p>
          <p className="mt-2 font-serif text-[28px] leading-none">{BUCKET_LABEL[d.bestTime]}</p>
          <ul className="mt-4 grid gap-2">
            {(Object.keys(d.byBucket) as (keyof typeof d.byBucket)[]).map((b) => (
              <li key={b} className="grid grid-cols-[72px_1fr_auto] items-center gap-3 text-[12.5px]">
                <span className="text-muted-foreground">{BUCKET_LABEL[b]}</span>
                <span className="bar h-2">
                  <span style={{ width: `${(d.byBucket[b] / bucketMax) * 100}%` }} />
                </span>
                <span className="whitespace-nowrap text-right text-muted-foreground tabular">{formatMinutes(d.byBucket[b])}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-5">
          <Fact label="Average session" value={formatMinutes(d.avgSession)} note={`Longest: ${formatMinutes(d.longestSession.minutes)}, ${formatDay(d.longestSession.day, { month: "short", day: "numeric" })}`} />
          <Fact label="Pace" value={d.pace.recent ? `${n(d.pace.recent)} pages/hr` : "–"} note={d.pace.recent ? paceNote : "Needs 10+ min of print or e-book reading in the last 4 weeks"} />
          <Fact
            label="Weekdays vs weekends"
            value={`${Math.round(weekdayPerDay)} · ${Math.round(weekendPerDay)}`}
            note={weekendPerDay > weekdayPerDay * 1.2 ? "Minutes a day. Weekends are your reading time." : weekdayPerDay > weekendPerDay * 1.2 ? "Minutes a day. You read more on weekdays." : "Minutes a day. Pretty even all week."}
          />
          <Fact label="Format mix" value={formats.map((x) => `${x.pct}%`).join(" · ") || "–"} note={formats.map((x) => x.label).join(" · ")} />
        </div>
      </div>
    </div>
  );
}

function Fact({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div>
      <p className="label">{label}</p>
      <p className="mt-1.5 font-serif text-[22px] leading-tight tabular">{value}</p>
      <p className="mt-1 text-[12px] text-muted-foreground">{note}</p>
    </div>
  );
}

function Tile({ label, value, unit, note }: { label: string; value: string; unit?: string; note: React.ReactNode }) {
  return (
    <div className="bg-card p-5">
      <p className="label">{label}</p>
      <p className="mt-2 flex items-baseline gap-1.5">
        <span className="font-serif text-[32px] leading-none tabular">{value}</span>
        {unit && <span className="text-[13px] text-muted-foreground">{unit}</span>}
      </p>
      <div className="mt-1.5 text-[12px] text-muted-foreground">{note}</div>
    </div>
  );
}
