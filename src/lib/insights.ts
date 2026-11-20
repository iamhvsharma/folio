import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getDaily, streakContext } from "./queries";
import { addDays, dayKey, longestStreak } from "./stats";
import type { Reader } from "./user";

import { bucketForHour, type Bucket } from "./social-math";

export { BUCKET_LABEL, bucketForHour } from "./social-math";

/** Reading-habit insights over all of the reader's sessions. Returns null without sessions. */
export async function getInsights(user: Reader) {
  const tz = user.timeZone;
  const rows = await db.execute<{ hour: number; dow: number; day: string; minutes: number; pages: number; format: "paper" | "ebook" | "audio" }>(sql`
    select extract(hour from s.started_at at time zone ${tz})::int as hour,
      extract(isodow from s.started_at at time zone ${tz})::int as dow,
      to_char(s.started_at at time zone ${tz}, 'YYYY-MM-DD') as day,
      s.minutes,
      (case s.format when 'paper' then greatest(s.end_page - s.start_page, 0)
        when 'ebook' then round(greatest(s.end_page - s.start_page, 0) * coalesce(b.page_count, 0) / 100.0)
        else 0 end)::int as pages,
      s.format
    from reading_sessions s join user_books ub on ub.id = s.user_book_id join books b on b.id = ub.book_id
    where s.user_id = ${user.id}
  `);
  const sessions = rows.rows;
  if (!sessions.length) return null;

  const byBucket: Record<Bucket, number> = { morning: 0, afternoon: 0, evening: 0, night: 0 };
  const byFormat = { paper: 0, ebook: 0, audio: 0 };
  let weekday = 0;
  let weekend = 0;
  let total = 0;
  let longest = sessions[0];
  for (const s of sessions) {
    byBucket[bucketForHour(s.hour)] += s.minutes;
    byFormat[s.format] += s.minutes;
    if (s.dow >= 6) weekend += s.minutes;
    else weekday += s.minutes;
    total += s.minutes;
    if (s.minutes > longest.minutes) longest = s;
  }
  const best = (Object.keys(byBucket) as Bucket[]).reduce((a, b) => (byBucket[b] > byBucket[a] ? b : a));

  // Pace: pages/hour (paper + ebook only) in the last 28 days vs the 28 before.
  const today = dayKey(new Date(), tz);
  const pace = (from: string, to: string) => {
    const s = sessions.filter((x) => x.format !== "audio" && x.day >= from && x.day <= to);
    const min = s.reduce((a, x) => a + x.minutes, 0);
    return min >= 10 ? Math.round((s.reduce((a, x) => a + x.pages, 0) / min) * 60) : null;
  };
  const recent = pace(addDays(today, -27), today);
  const previous = pace(addDays(today, -55), addDays(today, -28));

  return {
    sessions: sessions.length,
    totalMinutes: total,
    bestTime: best,
    byBucket,
    avgSession: Math.round(total / sessions.length),
    longestSession: { minutes: longest.minutes, day: longest.day },
    pace: { recent, previous, change: recent && previous ? Math.round(((recent - previous) / previous) * 100) : null },
    // Per-day averages, so 5 weekdays vs 2 weekend days compare fairly.
    weekdayVsWeekend: { weekdayPerDay: weekday / 5, weekendPerDay: weekend / 2, weekday, weekend },
    byFormat,
  };
}

/** Year-in-review numbers for the reader's current year. */
export async function getWrapped(user: Reader) {
  const tz = user.timeZone;
  const today = dayKey(new Date(), tz);
  const year = Number(today.slice(0, 4));
  const yearStr = String(year);

  const [daily, finished, quotes] = await Promise.all([
    getDaily(user.id, tz),
    db
      .select({ title: schema.books.title, authors: schema.books.authors, coverUrl: schema.books.coverUrl, rating: schema.userBooks.rating, finishedAt: schema.userBooks.finishedAt })
      .from(schema.userBooks)
      .innerJoin(schema.books, eq(schema.books.id, schema.userBooks.bookId))
      .where(
        and(
          eq(schema.userBooks.userId, user.id),
          eq(schema.userBooks.status, "finished"),
          sql`extract(year from ${schema.userBooks.finishedAt} at time zone ${tz}) = ${year}`,
        ),
      )
      .orderBy(desc(schema.userBooks.finishedAt)),
    db
      .select({ body: schema.notes.body, page: schema.notes.page, title: schema.books.title, authors: schema.books.authors, rating: schema.userBooks.rating })
      .from(schema.notes)
      .innerJoin(schema.userBooks, eq(schema.userBooks.id, schema.notes.userBookId))
      .innerJoin(schema.books, eq(schema.books.id, schema.userBooks.bookId))
      .where(
        and(
          eq(schema.userBooks.userId, user.id),
          eq(schema.notes.kind, "quote"),
          sql`extract(year from ${schema.notes.createdAt} at time zone ${tz}) = ${year}`,
        ),
      )
      .orderBy(desc(schema.notes.createdAt)),
  ]);

  const yearDays = daily.filter((d) => d.day.startsWith(yearStr));
  const minutes = yearDays.reduce((s, d) => s + d.minutes, 0);
  const pages = yearDays.reduce((s, d) => s + d.pages, 0);
  // Same bridge as the Stats page (rest days + spent freezes), so the two numbers agree.
  const readDays = yearDays.filter((d) => d.minutes > 0).map((d) => d.day);
  const { bridge } = await streakContext(user, new Set(daily.filter((d) => d.minutes > 0).map((d) => d.day)), today);
  const streak = longestStreak(readDays, bridge);

  const byMonth = new Map<string, number>();
  for (const d of yearDays) byMonth.set(d.day.slice(5, 7), (byMonth.get(d.day.slice(5, 7)) ?? 0) + d.minutes);
  const topMonthEntry = [...byMonth.entries()].sort((a, b) => b[1] - a[1])[0];
  const topMonth = topMonthEntry
    ? { name: new Date(`${yearStr}-${topMonthEntry[0]}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" }), minutes: topMonthEntry[1] }
    : null;

  const authorCount = new Map<string, number>();
  for (const b of finished) {
    const a = b.authors.split(",")[0].trim();
    authorCount.set(a, (authorCount.get(a) ?? 0) + 1);
  }
  const topAuthorEntry = [...authorCount.entries()].sort((a, b) => b[1] - a[1])[0];
  const topAuthor = topAuthorEntry ? { name: topAuthorEntry[0], books: topAuthorEntry[1] } : null;

  const topBook = [...finished].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))[0] ?? null;
  // Favourite quote: from the best-rated book that has one, else the most recent.
  const quote = [...quotes].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))[0] ?? null;

  return {
    year,
    books: finished.length,
    covers: finished.slice(0, 12).map((b) => ({ title: b.title, authors: b.authors, coverUrl: b.coverUrl })),
    pages,
    hours: Math.round(minutes / 60),
    minutes,
    readingDays: readDays.length,
    longestStreak: streak.length,
    topMonth,
    topAuthor,
    topBook: topBook ? { title: topBook.title, authors: topBook.authors, coverUrl: topBook.coverUrl, rating: topBook.rating } : null,
    quote: quote ? { body: quote.body, title: quote.title, authors: quote.authors, page: quote.page } : null,
  };
}

export type Wrapped = Awaited<ReturnType<typeof getWrapped>>;
