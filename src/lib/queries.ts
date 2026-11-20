import { and, asc, desc, eq, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Shelf } from "@/db/schema";
import type { Reader } from "./user";
import { addDays, currentStreak, dayKey, longestStreak, pagesPerDay, predictFinish, weekOf } from "./stats";

const { books, userBooks, readingSessions, notes } = schema;

export type LibraryItem = Awaited<ReturnType<typeof getLibrary>>[number];

const itemFields = {
  id: userBooks.id,
  status: userBooks.status,
  currentPage: userBooks.currentPage,
  rating: userBooks.rating,
  startedAt: userBooks.startedAt,
  finishedAt: userBooks.finishedAt,
  updatedAt: userBooks.updatedAt,
  bookId: books.id,
  olKey: books.olKey,
  title: books.title,
  authors: books.authors,
  coverUrl: books.coverUrl,
  pageCount: books.pageCount,
  publishedYear: books.publishedYear,
};

export type SortKey = "updated" | "finished" | "rating" | "title" | "author";

export async function getLibrary(userId: string, shelf?: Shelf, sort: SortKey = "updated") {
  const order: Record<SortKey, SQL[]> = {
    updated: [desc(userBooks.updatedAt)],
    finished: [sql`${userBooks.finishedAt} desc nulls last`, desc(userBooks.updatedAt)],
    rating: [sql`${userBooks.rating} desc nulls last`, desc(userBooks.updatedAt)],
    title: [asc(books.title)],
    author: [asc(books.authors), asc(books.title)],
  };
  return db
    .select(itemFields)
    .from(userBooks)
    .innerJoin(books, eq(books.id, userBooks.bookId))
    .where(shelf ? and(eq(userBooks.userId, userId), eq(userBooks.status, shelf)) : eq(userBooks.userId, userId))
    .orderBy(...order[sort]);
}

export async function getShelfCounts(userId: string): Promise<Record<Shelf, number>> {
  const rows = await db
    .select({ status: userBooks.status, n: sql<number>`count(*)::int` })
    .from(userBooks)
    .where(eq(userBooks.userId, userId))
    .groupBy(userBooks.status);
  const counts = { reading: 0, want: 0, finished: 0 };
  for (const r of rows) counts[r.status] = r.n;
  return counts;
}

/** Minutes and pages per local day, oldest first. */
export async function getDaily(userId: string, timeZone: string, userBookId?: string) {
  const day = sql<string>`to_char(${readingSessions.startedAt} at time zone ${timeZone}, 'YYYY-MM-DD')`;
  return db
    .select({
      day,
      minutes: sql<number>`sum(${readingSessions.minutes})::int`,
      pages: sql<number>`sum(greatest(${readingSessions.endPage} - ${readingSessions.startPage}, 0))::int`,
    })
    .from(readingSessions)
    .where(
      userBookId
        ? and(eq(readingSessions.userId, userId), eq(readingSessions.userBookId, userBookId))
        : eq(readingSessions.userId, userId),
    )
    // Positional refs: the tz param would otherwise be bound twice and Postgres can't match the expressions.
    .groupBy(sql`1`)
    .orderBy(sql`1`);
}


export async function getOverview(user: Reader) {
  const now = new Date();
  const today = dayKey(now, user.timeZone);
  const year = today.slice(0, 4);
  const [daily, reading, finishedThisYear] = await Promise.all([
    getDaily(user.id, user.timeZone),
    getLibrary(user.id, "reading", "updated"),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(userBooks)
      .where(
        and(
          eq(userBooks.userId, user.id),
          eq(userBooks.status, "finished"),
          sql`extract(year from ${userBooks.finishedAt} at time zone ${user.timeZone}) = ${Number(year)}`,
        ),
      )
      .then((r) => r[0]?.n ?? 0),
  ]);

  const byDay = new Map(daily.map((d) => [d.day, d]));
  const days = new Set(daily.filter((d) => d.minutes > 0).map((d) => d.day));
  const streak = currentStreak(days, today);
  const longest = longestStreak(days);
  const todayMinutes = byDay.get(today)?.minutes ?? 0;

  const yearDays = daily.filter((d) => d.day.startsWith(year));
  const yearMinutes = yearDays.reduce((s, d) => s + d.minutes, 0);
  const yearPages = yearDays.reduce((s, d) => s + d.pages, 0);
  const dayOfYear = Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${year}-01-01T00:00:00Z`)) / 864e5) + 1;
  const daysInYear = Number(year) % 4 === 0 ? 366 : 365;

  // Heatmap: 26 full weeks ending with this week (Mon–Sun columns).
  const weekStart = weekOf(today)[0];
  const heatStart = addDays(weekStart, -25 * 7);
  const heatmap = Array.from({ length: 26 * 7 }, (_, i) => {
    const d = addDays(heatStart, i);
    return { day: d, minutes: byDay.get(d)?.minutes ?? 0, future: d > today };
  });

  const weeks = Array.from({ length: 12 }, (_, i) => {
    const start = addDays(weekStart, -(11 - i) * 7);
    let pages = 0;
    for (let k = 0; k < 7; k++) pages += byDay.get(addDays(start, k))?.pages ?? 0;
    return { start, pages };
  });

  return {
    today,
    year: Number(year),
    goals: { daily: user.dailyMinutesGoal, yearly: user.yearlyBookGoal },
    todayMinutes,
    streak,
    readToday: days.has(today),
    longest,
    week: weekOf(today).map((d) => ({ day: d, minutes: byDay.get(d)?.minutes ?? 0 })),
    reading,
    finishedThisYear,
    yearMinutes,
    yearPages,
    readingDaysThisYear: yearDays.length,
    // Days since the first reading day this year, so new readers' daily averages aren't diluted.
    activeDays: yearDays.length ? Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${yearDays[0].day}T00:00:00Z`)) / 864e5) + 1 : 1,
    dayOfYear,
    daysInYear,
    pacePerDay: pagesPerDay(daily, today),
    heatmap,
    weeks,
  };
}

export async function getBookDetail(user: Reader, id: string) {
  const [item] = await db
    .select(itemFields)
    .from(userBooks)
    .innerJoin(books, eq(books.id, userBooks.bookId))
    .where(and(eq(userBooks.id, id), eq(userBooks.userId, user.id)));
  if (!item) return null;

  const [sessions, bookNotes, daily] = await Promise.all([
    db.select().from(readingSessions).where(eq(readingSessions.userBookId, id)).orderBy(desc(readingSessions.endedAt)),
    db.select().from(notes).where(eq(notes.userBookId, id)).orderBy(desc(notes.createdAt)),
    getDaily(user.id, user.timeZone, id),
  ]);

  const today = dayKey(new Date(), user.timeZone);
  const perDay = pagesPerDay(daily, today);
  const pagesLeft = item.pageCount ? Math.max(item.pageCount - item.currentPage, 0) : null;
  return {
    item,
    sessions,
    notes: bookNotes,
    pace: {
      pagesPerDay: perDay,
      finishDay: pagesLeft != null && item.status === "reading" ? predictFinish(pagesLeft, perDay, today) : null,
    },
  };
}
