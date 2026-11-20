import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/skeleton";
import { getMetrics, requireAdmin } from "@/lib/admin";
import { activeCounts, pct, retentionCohorts, weeklyTrend, type Rate } from "@/lib/metrics";
import { formatDay } from "@/lib/stats";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default function AdminPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Admin />
    </Suspense>
  );
}

const MOOD = ["", "😕", "😐", "🙂"];
const short = (d: string) => formatDay(d, { month: "short", day: "numeric" });
const of = (n: number, total: number): Rate => ({ n, of: total });
const showPct = (r: Rate) => (pct(r) === null ? "–" : `${pct(r)}%`);

async function Admin() {
  await requireAdmin();
  const m = await getMetrics();
  const today = new Date().toISOString().slice(0, 10);
  const active = activeCounts(m.readDays, today);
  const cohorts = retentionCohorts(m.readDays, today);
  const weeks = weeklyTrend(m.readDays, today);
  const { readers: r, activation: a, social: s } = m;
  const maxNew = Math.max(1, ...m.newPerDay.map((d) => d.total));
  const maxMin = Math.max(1, ...weeks.map((w) => w.minutes));

  return (
    <div className="rise">
      <h1 className="font-serif text-[30px] tracking-tight md:text-[36px]">Beta metrics</h1>
      <p className="mt-1 text-[13.5px] text-muted-foreground">From our own database. Days are UTC; “active” means logged a reading session.</p>

      <div className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-4">
        <Tile label="Readers" value={r.total} note={`${r.accounts} accounts · ${r.total - r.accounts} guests`} />
        <Tile label="With a book" value={r.withBooks} note={`${showPct(of(r.withBooks, r.total))} of readers`} />
        <Tile label="DAU / WAU" value={`${active.dau} / ${active.wau}`} note={`MAU ${active.mau}`} />
        <Tile label="Stickiness" value={showPct(of(active.dau, active.mau))} note="DAU ÷ MAU" />
      </div>

      <Card title="Reading more?" note="Per active reader, per UTC week. The top row is the week so far.">
        <Table head={["Week", "Active", "Days read", "Minutes", ""]}>
          {weeks.map((w) => (
            <tr key={w.week}>
              <Td>{short(w.week)}{w.partial && <span className="text-muted-foreground"> (so far)</span>}</Td>
              <Td>{w.active}</Td>
              <Td>{w.days}</Td>
              <Td>{w.minutes}</Td>
              <Td className="w-1/3"><Bar value={w.minutes} max={maxMin} /></Td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card
        title="Retention"
        note="Cohort = readers by the week of their first session. DN = share who read again on day N or later. Readers whose first session is under N days old are left out of DN."
      >
        <Table head={["First read", "Readers", "D1", "D7", "D30"]}>
          {cohorts.map((c) => (
            <tr key={c.week}>
              <Td>{short(c.week)}</Td>
              <Td>{c.size}</Td>
              {[c.d1, c.d7, c.d30].map((rate, i) => (
                <Td key={i} title={`${rate.n} of ${rate.of}`}>{showPct(rate)}</Td>
              ))}
            </tr>
          ))}
        </Table>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Activation" note={`Readers who joined 1–31 days ago (${a.joined}), within a day of joining. Every new browser counts, including bounces.`}>
          <Funnel rows={[["Finished onboarding", a.onboarded], ["Added a book", a.added], ["Logged a session", a.read], ["All three", a.all]]} total={a.joined} />
        </Card>
        <Card title="Social & push" note={`Share of ${r.accounts} accounts unless noted.`}>
          <Funnel
            rows={[
              ["Public profile", r.publicAccounts],
              ["Follow someone", s.following],
              ["Invited by a friend", r.invited],
              ["Push on", s.pushReaders],
              ["In a challenge", s.challengers],
            ]}
            total={r.accounts}
          />
          <p className="mt-3 text-[12.5px] text-muted-foreground tabular">
            {s.follows} follows · {s.nudges} nudges from {s.nudgers} readers · {s.reactions} reactions from {s.reactors} · {s.pushDevices} push devices
          </p>
        </Card>
      </div>

      <Card title="New readers" note="Per day, last 30 days. Darker = accounts.">
        <div className="flex h-24 items-end gap-[3px]">
          {m.newPerDay.map((d) => (
            <div key={d.day} className="flex h-full flex-1 flex-col justify-end" title={`${short(d.day)}: ${d.total} (${d.accounts} accounts)`}>
              <div className="rounded-t-sm bg-primary/25" style={{ height: `${((d.total - d.accounts) / maxNew) * 100}%` }} />
              <div className="bg-primary" style={{ height: `${(d.accounts / maxNew) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex justify-between text-[11.5px] text-muted-foreground">
          <span>{short(m.newPerDay[0].day)}</span>
          <span>Today</span>
        </div>
      </Card>

      <Card title="Feedback" note="Latest 100.">
        {m.feedback.length === 0 ? (
          <p className="text-[13.5px] text-muted-foreground">Nothing yet.</p>
        ) : (
          <Table head={["When", "", "Message", "Page", "Reader"]}>
            {m.feedback.map((f) => (
              <tr key={f.id} className="align-top">
                <Td className="whitespace-nowrap">{short(f.createdAt.slice(0, 10))}</Td>
                <Td>{MOOD[f.mood ?? 0]}</Td>
                <Td className="min-w-64 whitespace-pre-wrap">{f.message}</Td>
                <Td className="text-muted-foreground">{f.page}</Td>
                <Td className="text-muted-foreground">{f.email ?? "Guest"}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: string | number; note: string }) {
  return (
    <div className="bg-card p-5">
      <p className="label">{label}</p>
      <p className="mt-2 font-serif text-[32px] leading-none tabular">{value}</p>
      <p className="mt-1.5 text-[12px] text-muted-foreground">{note}</p>
    </div>
  );
}

function Card({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="card mt-4 p-5 md:p-6">
      <h2 className="font-serif text-[21px] tracking-tight">{title}</h2>
      <p className="mt-1 mb-4 text-[13px] text-muted-foreground">{note}</p>
      {children}
    </section>
  );
}

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="scroll-x">
      <table className="w-full text-left text-[13.5px] tabular">
        <thead>
          <tr className="border-b border-border">
            {head.map((h, i) => (
              <th key={i} className="label py-2 pr-4 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}

function Td({ children, className = "", title }: { children?: React.ReactNode; className?: string; title?: string }) {
  return <td className={`py-2 pr-4 ${className}`} title={title}>{children}</td>;
}

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <div className="bar">
      <span style={{ width: `${(value / max) * 100}%` }} />
    </div>
  );
}

function Funnel({ rows, total }: { rows: [string, number][]; total: number }) {
  return (
    <ul className="space-y-3">
      {rows.map(([label, n]) => (
        <li key={label}>
          <div className="flex justify-between text-[13.5px] tabular">
            <span>{label}</span>
            <span className="text-muted-foreground">
              {n} · {showPct(of(n, total))}
            </span>
          </div>
          <div className="mt-1.5">
            <Bar value={n} max={Math.max(total, 1)} />
          </div>
        </li>
      ))}
    </ul>
  );
}
