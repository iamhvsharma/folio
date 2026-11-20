import { and, asc, desc, eq, gte, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Shelf } from "@/db/schema";
import { effectiveTotal } from "./library";
import type { Reader } from "./user";
import { addDays, currentStreak, dayKey, isRestDay, longestStreak, missedDaysBeforeToday, pagesPerDay, predictFinish, weekOf, type DayKey } from "./stats";

const { books, userBooks, readingSessions, notes, collections, collectionBooks, loans, users, streakFreezeDays } = schema;

export type LibraryItem = Awaited<ReturnType<typeof getLibrary>>[number];

const itemFields = {
  id: userBooks.id,
  status: userBooks.status,
  format: userBooks.format,
  currentPage: userBooks.currentPage,
  total: userBooks.total,
  owned: userBooks.owned,
  location: userBooks.location,
  shareToken: userBooks.shareToken,
  targetDate: userBooks.targetDate,
  review: userBooks.review,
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
  isbn: books.isbn,
};

/** Adds `progressTotal`: the total in the book's unit (pages / percent / minutes), or null when unknown. */
function withTotal<T extends { format: "paper" | "ebook" | "audio"; total: number | null; pageCount: number | null }>(row: T) {
  return { ...row, progressTotal: effectiveTotal(row.format, row.total, row.pageCount) };
}

export type SortKey = "updated" | "finished" | "rating" | "title" | "author";

export async function getLibrary(userId: string, shelf?: Shelf, sort: SortKey = "updated", collectionId?: string) {
  const order: Record<SortKey, SQL[]> = {
    updated: [desc(userBooks.updatedAt)],
    finished: [sql`${userBooks.finishedAt} desc nulls last`, desc(userBooks.updatedAt)],
    rating: [sql`${userBooks.rating} desc nulls last`, desc(userBooks.updatedAt)],
    title: [asc(books.title)],
    author: [asc(books.authors), asc(books.title)],
  };
  const rows = await db
    .select(itemFields)
    .from(userBooks)
    .innerJoin(books, eq(books.id, userBooks.bookId))
    .where(
      and(
        eq(userBooks.userId, userId),
        shelf ? eq(userBooks.status, shelf) : undefined,
        collectionId
          ? sql`${userBooks.id} in (select ${collectionBooks.userBookId} from ${collectionBooks} where ${collectionBooks.collectionId} = ${collectionId})`
          : undefined,
      ),
    )
    .orderBy(...order[sort]);
  return rows.map(withTotal);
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

/**
 * Minutes and pages per local day, oldest first.
 * Across the library, `pages` converts e-book percent to pages (when the page count is known) and skips audiobooks.
 * For a single book (`userBookId`), `pages` is progress in that book's own unit.
 */
export async function getDaily(userId: string, timeZone: string, userBookId?: string) {
  const day = sql<string>`to_char(${readingSessions.startedAt} at time zone ${timeZone}, 'YYYY-MM-DD')`;
  const delta = sql`greatest(${readingSessions.endPage} - ${readingSessions.startPage}, 0)`;
  const pages = userBookId
    ? sql<number>`sum(${delta})::int`
    : sql<number>`coalesce(sum(case ${readingSessions.format}
        when 'paper' then ${delta}
        when 'ebook' then round(${delta} * coalesce(${books.pageCount}, 0) / 100.0)
        else 0 end), 0)::int`;
  return db
    .select({ day, minutes: sql<number>`sum(${readingSessions.minutes})::int`, pages })
    .from(readingSessions)
    .innerJoin(userBooks, eq(userBooks.id, readingSessions.userBookId))
    .innerJoin(books, eq(books.id, userBooks.bookId))
    .where(
      userBookId
        ? // Per-book pace only uses sessions logged in the book's current unit.
          and(eq(readingSessions.userId, userId), eq(readingSessions.userBookId, userBookId), eq(readingSessions.format, userBooks.format))
        : eq(readingSessions.userId, userId),
    )
    // Positional refs: the tz param would otherwise be bound twice and Postgres can't match the expressions.
    .groupBy(sql`1`)
    .orderBy(sql`1`);
}


export const MAX_FREEZES = 2;

const daysBetween = (from: DayKey, to: DayKey) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5);

/**
 * Rest days + spent freezes as a streak "bridge". If the reader missed days since their last
 * reading day and has enough freezes banked, spend them now (idempotent and race-safe).
 */
export async function streakContext(user: Pick<Reader, "id" | "restDays" | "streakFreezes">, days: Set<DayKey>, today: DayKey) {
  const rows = await db.select({ day: streakFreezeDays.day }).from(streakFreezeDays).where(eq(streakFreezeDays.userId, user.id));
  const frozen = new Set(rows.map((r) => r.day));
  const bridge = (d: DayKey) => isRestDay(user.restDays, d) || frozen.has(d);
  let freezes = user.streakFreezes;
  let usedNow: DayKey[] = [];

  const gap = missedDaysBeforeToday(days, today, bridge);
  if (gap.length > 0 && gap.length <= freezes) {
    usedNow = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(streakFreezeDays)
        .values(gap.map((day) => ({ userId: user.id, day })))
        .onConflictDoNothing()
        .returning({ day: streakFreezeDays.day });
      if (!inserted.length) return [];
      const ok = await tx
        .update(users)
        .set({ streakFreezes: sql`${users.streakFreezes} - ${inserted.length}` })
        .where(and(eq(users.id, user.id), gte(users.streakFreezes, inserted.length)))
        .returning({ id: users.id });
      if (!ok.length) tx.rollback();
      return inserted.map((r) => r.day);
    }).catch(() => []);
    for (const d of usedNow) frozen.add(d);
    freezes -= usedNow.length;
  }
  return { bridge, frozen, freezes, usedNow };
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
  const ctx = await streakContext(user, days, today);
  const streak = currentStreak(days, today, ctx.bridge);
  const longest = longestStreak(days, ctx.bridge);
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

  // Daily plan: for each book in progress, how much to read today to land on its finish-by date.
  const daysLeftInYear = daysInYear - dayOfYear + 1;
  const booksToGo = Math.max(user.yearlyBookGoal - finishedThisYear, 1);
  const plan = await Promise.all(
    reading.slice(0, 6).map(async (b) => {
      if (!b.progressTotal) return null;
      const bookDaily = await getDaily(user.id, user.timeZone, b.id);
      const doneToday = bookDaily.find((d) => d.day === today)?.pages ?? 0;
      const left = Math.max(b.progressTotal - b.currentPage, 0);
      const leftAtStartOfDay = left + doneToday;
      const pace = pagesPerDay(bookDaily, today);
      const suggested =
        predictFinish(left, pace, today) ?? addDays(today, Math.max(1, Math.ceil(daysLeftInYear / booksToGo)) - 1);
      const daysRemaining = b.targetDate ? daysBetween(today, b.targetDate) + 1 : null;
      const needToday =
        daysRemaining === null ? null : daysRemaining <= 0 ? leftAtStartOfDay : Math.ceil(leftAtStartOfDay / daysRemaining);
      return {
        id: b.id,
        title: b.title,
        format: b.format,
        targetDate: b.targetDate,
        suggestedDate: suggested,
        overdue: daysRemaining !== null && daysRemaining <= 0 && left > 0,
        needToday,
        doneToday,
        left,
      };
    }),
  );

  return {
    today,
    year: Number(year),
    plan: Object.fromEntries(plan.filter((p) => p !== null).map((p) => [p.id, p])),
    goals: { daily: user.dailyMinutesGoal, yearly: user.yearlyBookGoal },
    todayMinutes,
    streak,
    readToday: days.has(today),
    longest,
    week: weekOf(today).map((d) => ({
      day: d,
      minutes: byDay.get(d)?.minutes ?? 0,
      rest: isRestDay(user.restDays, d),
      frozen: ctx.frozen.has(d),
    })),
    freezes: ctx.freezes,
    maxFreezes: MAX_FREEZES,
    freezeUsedNow: ctx.usedNow,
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

  const [sessions, bookNotes, daily, bookCollections, bookLoans] = await Promise.all([
    db.select().from(readingSessions).where(eq(readingSessions.userBookId, id)).orderBy(desc(readingSessions.endedAt)),
    db.select().from(notes).where(eq(notes.userBookId, id)).orderBy(desc(notes.createdAt)),
    getDaily(user.id, user.timeZone, id),
    db
      .select({ id: collectionBooks.collectionId })
      .from(collectionBooks)
      .where(eq(collectionBooks.userBookId, id))
      .then((r) => r.map((x) => x.id)),
    db.select().from(loans).where(eq(loans.userBookId, id)).orderBy(desc(loans.startedOn), desc(loans.createdAt)),
  ]);

  const full = withTotal(item);
  const today = dayKey(new Date(), user.timeZone);
  const perDay = pagesPerDay(daily, today);
  const pagesLeft = full.progressTotal ? Math.max(full.progressTotal - item.currentPage, 0) : null;
  return {
    item: full,
    sessions,
    notes: bookNotes,
    collectionIds: bookCollections,
    loans: bookLoans,
    pace: {
      pagesPerDay: perDay,
      finishDay: pagesLeft != null && item.status === "reading" ? predictFinish(pagesLeft, perDay, today) : null,
    },
  };
}

export async function getCollections(userId: string) {
  return db
    .select({
      id: collections.id,
      name: collections.name,
      shareToken: collections.shareToken,
      count: sql<number>`(select count(*)::int from ${collectionBooks} where ${collectionBooks.collectionId} = ${collections.id})`,
    })
    .from(collections)
    .where(eq(collections.userId, userId))
    .orderBy(asc(collections.name));
}

export async function getLocations(userId: string): Promise<string[]> {
  const rows = await db
    .selectDistinct({ location: userBooks.location })
    .from(userBooks)
    .where(and(eq(userBooks.userId, userId), sql`${userBooks.location} is not null`));
  return rows.map((r) => r.location!).sort();
}

export async function getActiveLoans(userId: string) {
  return db
    .select({
      id: loans.id,
      direction: loans.direction,
      person: loans.person,
      startedOn: loans.startedOn,
      dueOn: loans.dueOn,
      userBookId: loans.userBookId,
      title: books.title,
      authors: books.authors,
      coverUrl: books.coverUrl,
    })
    .from(loans)
    .innerJoin(userBooks, eq(userBooks.id, loans.userBookId))
    .innerJoin(books, eq(books.id, userBooks.bookId))
    .where(and(eq(loans.userId, userId), sql`${loans.returnedOn} is null`))
    .orderBy(sql`${loans.dueOn} asc nulls last`, desc(loans.startedOn));
}
