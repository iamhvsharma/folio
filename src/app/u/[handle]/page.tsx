import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { and, desc, eq } from "drizzle-orm";
import { Flame, Quote } from "lucide-react";
import { db, schema } from "@/db";
import { Cover } from "@/components/cover";
import { Stars } from "@/components/ui";
import { getUnlockedBadges } from "@/lib/progress";
import { getLibrary, getOverview } from "@/lib/queries";
import { formatDay, heatLevel } from "@/lib/stats";
import type { Reader } from "@/lib/user";
import { PublicShell } from "../../s/shell";
import { FollowSection } from "./follow";

const HANDLE = /^[a-z0-9_-]{3,24}$/;

async function findProfile(handle: string) {
  if (!HANDLE.test(handle)) return null;
  const [row] = await db
    .select({ reader: schema.users, accountName: schema.user.name })
    .from(schema.users)
    .leftJoin(schema.user, eq(schema.user.id, schema.users.authUserId))
    .where(and(eq(schema.users.handle, handle), eq(schema.users.isPublic, true)));
  return row ?? null;
}

export async function generateMetadata({ params }: PageProps<"/u/[handle]">): Promise<Metadata> {
  const { handle } = await params;
  const p = await findProfile(handle);
  if (!p) return { title: "Profile not found", robots: { index: false } };
  const name = p.reader.displayName || p.accountName || handle;
  return {
    title: `${name} (@${handle})`,
    description: p.reader.bio || `What ${name} is reading on Folio.`,
    robots: { index: true, follow: true },
  };
}

export default function ProfilePage({ params }: PageProps<"/u/[handle]">) {
  return (
    <PublicShell>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
        <Profile params={params} />
      </Suspense>
    </PublicShell>
  );
}

async function Profile({ params }: Pick<PageProps<"/u/[handle]">, "params">) {
  const { handle } = await params;
  const p = await findProfile(handle);
  if (!p) notFound();
  const r = p.reader;
  const name = r.displayName || p.accountName || handle;
  // Stats use the reader's own timezone (saved with their reminder settings).
  const asReader = { ...r, timeZone: r.reminderTimeZone, account: null } as Reader;
  const [o, finished, quotes, badges] = await Promise.all([
    getOverview(asReader),
    getLibrary(r.id, "finished", "finished"),
    db
      .select({ id: schema.notes.id, body: schema.notes.body, page: schema.notes.page, title: schema.books.title })
      .from(schema.notes)
      .innerJoin(schema.userBooks, eq(schema.userBooks.id, schema.notes.userBookId))
      .innerJoin(schema.books, eq(schema.books.id, schema.userBooks.bookId))
      .where(and(eq(schema.userBooks.userId, r.id), eq(schema.notes.kind, "quote")))
      .orderBy(desc(schema.notes.createdAt))
      .limit(6),
    getUnlockedBadges(r.id).then((b) => b.filter((x) => x.id !== "welcome")),
  ]);
  const thisYear = finished.filter((b) => b.finishedAt && b.finishedAt.getUTCFullYear() === o.year);
  const goalPct = Math.min(100, (o.finishedThisYear / o.goals.yearly) * 100);
  const readDays = o.heatmap.filter((d) => !d.future && d.minutes > 0).length;

  return (
    <div className="rise">
      <div className="flex items-center gap-4">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-accent font-serif text-[26px] uppercase text-accent-foreground">{name.slice(0, 1)}</span>
        <div className="min-w-0">
          <h1 className="font-serif text-[32px] leading-tight tracking-tight md:text-[40px]">{name}</h1>
          <p className="text-muted-foreground">@{handle}</p>
        </div>
      </div>
      {r.bio && <p className="mt-4 max-w-xl text-[15px] leading-relaxed">{r.bio}</p>}
      <Suspense fallback={<div className="mt-4 h-8" />}>
        <FollowSection userId={r.id} handle={handle} />
      </Suspense>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="card p-5 sm:col-span-2">
          <p className="label">{o.year} goal</p>
          <p className="mt-2 flex items-baseline gap-2">
            <span className="font-serif text-[40px] leading-none tabular">{o.finishedThisYear}</span>
            <span className="text-muted-foreground">of {o.goals.yearly} books</span>
          </p>
          <div className="bar mt-4 h-2">
            <span style={{ width: `${goalPct}%` }} />
          </div>
        </div>
        <div className="card flame-glow p-5">
          <p className="label">Streak</p>
          <p className="mt-2 flex items-baseline gap-2">
            <span className="font-serif text-[40px] leading-none tabular">{o.streak}</span>
            <span className="text-muted-foreground">days</span>
            <Flame className="ml-auto h-5 w-5 fill-streak text-streak" />
          </p>
        </div>
      </div>

      {badges.length > 0 && (
        <section className="mt-6" aria-label="Badges">
          <ul className="flex flex-wrap gap-2">
            {badges.map((b) => (
              <li key={b.id} className="badge border border-border bg-card py-1 pl-1.5 pr-3 text-[12.5px]" title={b.description}>
                <span className="text-[16px] leading-none" aria-hidden="true">
                  {b.emoji}
                </span>
                {b.name}
              </li>
            ))}
          </ul>
        </section>
      )}

      {o.reading.length > 0 && (
        <section className="mt-10">
          <h2 className="font-serif text-[22px] tracking-tight">Currently reading</h2>
          <div className="mt-4 grid grid-cols-2 gap-5 sm:grid-cols-4">
            {o.reading.slice(0, 4).map((b) => {
              const pct = b.progressTotal ? Math.round((b.currentPage / b.progressTotal) * 100) : null;
              return (
                <div key={b.id} className="min-w-0">
                  <Cover title={b.title} authors={b.authors} coverUrl={b.coverUrl} className="w-full" />
                  <p className="mt-2.5 line-clamp-2 font-serif text-[15px] leading-tight">{b.title}</p>
                  {pct !== null && (
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="bar">
                        <span style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-[11px] text-muted-foreground tabular">{pct}%</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="card mt-10 p-5">
        <h2 className="font-serif text-[20px] tracking-tight">Reading days</h2>
        <p className="text-[13px] text-muted-foreground tabular">{readDays} days in the last 26 weeks</p>
        <div className="scroll-x mt-4 pb-1">
          <div className="heat w-max" role="img" aria-label={`${readDays} reading days in the last 26 weeks`}>
            {o.heatmap.map((d) => (
              <i key={d.day} data-l={heatLevel(d.minutes) || undefined} data-future={d.future || undefined} title={formatDay(d.day)} />
            ))}
          </div>
        </div>
      </section>

      {thisYear.length > 0 && (
        <section className="mt-10">
          <h2 className="font-serif text-[22px] tracking-tight">Finished in {o.year}</h2>
          <div className="mt-4 grid grid-cols-3 gap-4 sm:grid-cols-6">
            {thisYear.slice(0, 18).map((b) => (
              <div key={b.id} className="min-w-0" title={`${b.title} — ${b.authors}`}>
                <Cover title={b.title} authors={b.authors} coverUrl={b.coverUrl} className="w-full" />
                {b.rating && (
                  <div className="mt-1.5">
                    <Stars value={b.rating} size="h-3 w-3" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {quotes.length > 0 && (
        <section className="mt-10">
          <h2 className="font-serif text-[22px] tracking-tight">Favorite lines</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {quotes.map((q) => (
              <figure key={q.id} className="rounded-xl border border-border bg-card p-5">
                <Quote className="h-4 w-4 fill-primary/70 text-primary/70" />
                <blockquote className="mt-2 line-clamp-6 whitespace-pre-line font-serif text-[17px] italic leading-snug">“{q.body}”</blockquote>
                <figcaption className="mt-3 text-[12px] text-muted-foreground">
                  {q.title}
                  {q.page != null ? `, p. ${q.page}` : ""}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
