import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, HttpError, route } from "@/lib/api";
import { getUser } from "@/lib/user";

export const GET = route(async () => NextResponse.json({ user: await getUser() }));

const isTimeZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

const Patch = z
  .object({
    yearlyBookGoal: z.number().int().min(1).max(365).optional(),
    dailyMinutesGoal: z.number().int().min(5).max(600).optional(),
    reminderDays: z.number().int().min(0).max(127).optional(),
    reminderTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Pick a valid time").optional(),
    reminderTimeZone: z.string().refine(isTimeZone, "Unknown timezone").optional(),
    restDays: z.number().int().min(0).max(126, "Keep at least one reading day").optional(),
    onboarded: z.literal(true).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const PATCH = route(async (req: Request) => {
  const user = await getUser();
  const input = await body(req, Patch);
  if (input.reminderDays && !user.account) throw new HttpError(403, "Sign in to turn on email reminders");
  const { onboarded, ...fields } = input;
  const [updated] = await db
    .update(schema.users)
    .set({ ...fields, ...(onboarded ? { onboardedAt: user.onboardedAt ?? new Date() } : {}) })
    .where(eq(schema.users.id, user.id))
    .returning();
  return NextResponse.json({ user: updated });
});
