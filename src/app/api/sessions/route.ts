import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, route } from "@/lib/api";
import { effectiveTotal, findOwnedBook } from "@/lib/library";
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

  const { ub, pageCount: catalogPages } = await findOwnedBook(user.id, input.userBookId);
  const pageCount = effectiveTotal(ub.format, ub.total, catalogPages); // total in the book's own unit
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
      format: ub.format,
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
