import { NextResponse } from "next/server";
import { and, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { HttpError, route } from "@/lib/api";
import { sendEmail } from "@/lib/email";
import { dayKey, formatDay, weekdayIndex } from "@/lib/stats";

const APP_URL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";

function localTime(tz: string, now: Date) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
}

/**
 * Sends due reading reminders and loan-due reminders. Run it every 15 minutes (vercel.json cron).
 * Each reminder goes out at most once per local day.
 */
export const GET = route(async (req: Request) => {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (secret ? auth !== `Bearer ${secret}` : process.env.NODE_ENV === "production") throw new HttpError(401, "Unauthorized");

  const now = new Date();
  let reading = 0;
  let loanReminders = 0;

  // Reading reminders
  const readers = await db
    .select({ id: schema.users.id, days: schema.users.reminderDays, time: schema.users.reminderTime, tz: schema.users.reminderTimeZone, last: schema.users.lastReminderOn, goal: schema.users.dailyMinutesGoal, email: schema.user.email })
    .from(schema.users)
    .innerJoin(schema.user, eq(schema.user.id, schema.users.authUserId))
    .where(sql`${schema.users.reminderDays} > 0`);

  for (const r of readers) {
    const today = dayKey(now, r.tz);
    if (r.last === today || !(r.days & (1 << weekdayIndex(today))) || localTime(r.tz, now) < r.time) continue;
    const [{ read }] = await db
      .select({ read: sql<boolean>`exists(select 1 from ${schema.readingSessions} where ${schema.readingSessions.userId} = ${r.id}
        and to_char(${schema.readingSessions.startedAt} at time zone ${r.tz}, 'YYYY-MM-DD') = ${today})` })
      .from(sql`(select 1) as one`);
    // Mark the day handled either way so we don't re-check (or re-send) until tomorrow.
    await db.update(schema.users).set({ lastReminderOn: today }).where(eq(schema.users.id, r.id));
    if (read) continue;
    const [book] = await db
      .select({ title: schema.books.title, id: schema.userBooks.id })
      .from(schema.userBooks)
      .innerJoin(schema.books, eq(schema.books.id, schema.userBooks.bookId))
      .where(and(eq(schema.userBooks.userId, r.id), eq(schema.userBooks.status, "reading")))
      .orderBy(desc(schema.userBooks.updatedAt))
      .limit(1);
    await sendEmail({
      to: r.email,
      subject: book ? `${r.goal} minutes with ${book.title}?` : "Time to read?",
      text: book
        ? `Your daily ${r.goal} minutes are waiting. Pick up ${book.title} where you left off:\n\n${APP_URL}/session/${book.id}\n\nChange or turn off reminders in Settings: ${APP_URL}/settings`
        : `Your daily ${r.goal} minutes are waiting:\n\n${APP_URL}\n\nChange or turn off reminders in Settings: ${APP_URL}/settings`,
    });
    reading++;
  }

  // Loan due reminders (on or after the due date, once per day while unreturned)
  const due = await db
    .select({ id: schema.loans.id, direction: schema.loans.direction, person: schema.loans.person, dueOn: schema.loans.dueOn, last: schema.loans.lastReminderOn, tz: schema.users.reminderTimeZone, email: schema.user.email, title: schema.books.title, userBookId: schema.loans.userBookId })
    .from(schema.loans)
    .innerJoin(schema.users, eq(schema.users.id, schema.loans.userId))
    .innerJoin(schema.user, eq(schema.user.id, schema.users.authUserId))
    .innerJoin(schema.userBooks, eq(schema.userBooks.id, schema.loans.userBookId))
    .innerJoin(schema.books, eq(schema.books.id, schema.userBooks.bookId))
    .where(and(isNull(schema.loans.returnedOn), isNotNull(schema.loans.dueOn)));

  for (const l of due) {
    const today = dayKey(now, l.tz);
    if (!l.dueOn || l.dueOn > today || l.last === today) continue;
    await db.update(schema.loans).set({ lastReminderOn: today }).where(eq(schema.loans.id, l.id));
    await sendEmail({
      to: l.email,
      subject: l.direction === "lent" ? `${l.title} is due back from ${l.person}` : `${l.title} is due back to ${l.person}`,
      text: `${l.direction === "lent" ? `${l.person} has had ${l.title}` : `You borrowed ${l.title} from ${l.person}`}, due ${formatDay(l.dueOn, { month: "long", day: "numeric" })}.\n\nMark it returned: ${APP_URL}/books/${l.userBookId}`,
    });
    loanReminders++;
  }

  return NextResponse.json({ reading, loans: loanReminders });
});
