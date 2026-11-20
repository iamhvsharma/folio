import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { recordActivity } from "@/lib/activity";
import { body, route } from "@/lib/api";
import { effectiveTotal, findOwnedBook } from "@/lib/library";
import { isStreakMilestone } from "@/lib/friends-math";
import { recordShelfActivity } from "@/lib/friends";
import { tryCheckProgress } from "@/lib/progress";
import { getDaily, MAX_FREEZES, streakContext } from "@/lib/queries";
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

  const days = new Set(before.filter((d) => d.minutes > 0).map((d) => d.day));
  days.add(today);
  const ctx = await streakContext(user, days, today);
  const streak = currentStreak(days, today, ctx.bridge);
  // Every full week of streak earns a freeze (banked up to MAX_FREEZES), once per day.
  const earnedFreeze = minutesBefore === 0 && streak > 0 && streak % 7 === 0 && ctx.freezes < MAX_FREEZES;
  if (earnedFreeze) {
    await db
      .update(schema.users)
      .set({ streakFreezes: sql`least(${schema.users.streakFreezes} + 1, ${MAX_FREEZES})` })
      .where(eq(schema.users.id, user.id));
  }
  if (ub.status !== "reading") await recordShelfActivity(user.id, ub.bookId, "reading");
  if (minutesBefore === 0 && isStreakMilestone(streak)) await recordActivity(user.id, "streak", { data: { days: streak } });
  const todayMinutes = minutesBefore + input.minutes;
  const progress = await tryCheckProgress(user, input.minutes);
  return NextResponse.json(
    {
      ...progress,
      streak,
      earnedFreeze,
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
