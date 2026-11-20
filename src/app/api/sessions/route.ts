import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, HttpError, route } from "@/lib/api";
import { getDaily } from "@/lib/queries";
import { shelfTransition } from "@/lib/shelf";
import { currentStreak, dayKey } from "@/lib/stats";
import { getUser } from "@/lib/user";

const NewSession = z.object({
  userBookId: z.uuid(),
  minutes: z.number().int().min(1, "Sessions under a minute aren't saved").max(720),
  endPage: z.number().int().min(0).max(20000),
});

export const POST = route(async (req: Request) => {
  const user = await getUser();
  const input = await body(req, NewSession);

  const [row] = await db
    .select({ ub: schema.userBooks, pageCount: schema.books.pageCount })
    .from(schema.userBooks)
    .innerJoin(schema.books, eq(schema.books.id, schema.userBooks.bookId))
    .where(and(eq(schema.userBooks.id, input.userBookId), eq(schema.userBooks.userId, user.id)));
  if (!row) throw new HttpError(404, "Book not found");

  const { ub, pageCount } = row;
  const endPage = pageCount ? Math.min(input.endPage, pageCount) : input.endPage;
  const endedAt = new Date();
  const startedAt = new Date(endedAt.getTime() - input.minutes * 60_000);
  const today = dayKey(endedAt, user.timeZone);

  const before = await getDaily(user.id, user.timeZone);
  const minutesBefore = before.find((d) => d.day === today)?.minutes ?? 0;

  await db.transaction(async (tx) => {
    await tx.insert(schema.readingSessions).values({
      userId: user.id,
      userBookId: ub.id,
      startedAt,
      endedAt,
      minutes: input.minutes,
      startPage: ub.currentPage,
      endPage,
    });
    await tx
      .update(schema.userBooks)
      .set({
        currentPage: endPage,
        updatedAt: endedAt,
        ...(ub.status !== "reading" ? shelfTransition("reading", ub, pageCount, endedAt) : {}),
      })
      .where(eq(schema.userBooks.id, ub.id));
  });

  const days = new Set(before.map((d) => d.day));
  days.add(today);
  const todayMinutes = minutesBefore + input.minutes;
  return NextResponse.json(
    {
      streak: currentStreak(days, today),
      firstToday: minutesBefore === 0,
      todayMinutes,
      goalMetNow: minutesBefore < user.dailyMinutesGoal && todayMinutes >= user.dailyMinutesGoal,
      pagesRead: Math.max(endPage - ub.currentPage, 0),
      pagesLeft: pageCount ? pageCount - endPage : null,
      reachedEnd: !!pageCount && endPage >= pageCount,
    },
    { status: 201 },
  );
});
