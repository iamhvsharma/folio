import { NextResponse } from "next/server";
import { and, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, HttpError, route } from "@/lib/api";
import { getUser } from "@/lib/user";

const MAX_PER_DAY = 10;

const Feedback = z.object({
  message: z.string().trim().min(1, "Write a few words first").max(2000, "Keep it under 2,000 characters"),
  mood: z.number().int().min(1).max(3).nullish(),
  page: z.string().max(300).nullish(),
});

export const POST = route(async (req: Request) => {
  const user = await getUser();
  const { message, mood, page } = await body(req, Feedback);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.feedback)
    .where(and(eq(schema.feedback.userId, user.id), gt(schema.feedback.createdAt, sql`now() - interval '1 day'`)));
  if (n >= MAX_PER_DAY) throw new HttpError(429, "Thanks, that's plenty for today. Try again tomorrow.");
  await db.insert(schema.feedback).values({ userId: user.id, message, mood: mood ?? null, page: page ?? null });
  return NextResponse.json({ ok: true }, { status: 201 });
});
