import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, route } from "@/lib/api";
import { getUser } from "@/lib/user";

export const GET = route(async () => NextResponse.json({ user: await getUser() }));

const Goals = z
  .object({
    yearlyBookGoal: z.number().int().min(1).max(365).optional(),
    dailyMinutesGoal: z.number().int().min(5).max(600).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const PATCH = route(async (req: Request) => {
  const user = await getUser();
  const input = await body(req, Goals);
  const [updated] = await db.update(schema.users).set(input).where(eq(schema.users.id, user.id)).returning();
  return NextResponse.json({ user: updated });
});
