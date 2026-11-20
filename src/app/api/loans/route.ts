import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, route } from "@/lib/api";
import { findOwnedBook } from "@/lib/library";
import { getActiveLoans } from "@/lib/queries";
import { dayKey } from "@/lib/stats";
import { getUser } from "@/lib/user";

export const GET = route(async () => {
  const user = await getUser();
  return NextResponse.json({ loans: await getActiveLoans(user.id) });
});

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-01");

const NewLoan = z
  .object({
    userBookId: z.uuid(),
    direction: z.enum(["lent", "borrowed"]),
    person: z.string().trim().min(1, "Who has it?").max(80),
    startedOn: isoDay.optional(),
    dueOn: isoDay.nullish(),
  })
  .refine((v) => !v.dueOn || !v.startedOn || v.dueOn >= v.startedOn, { message: "Due date is before the start date", path: ["dueOn"] });

export const POST = route(async (req: Request) => {
  const user = await getUser();
  const input = await body(req, NewLoan);
  await findOwnedBook(user.id, input.userBookId);
  const [loan] = await db
    .insert(schema.loans)
    .values({
      userId: user.id,
      userBookId: input.userBookId,
      direction: input.direction,
      person: input.person,
      startedOn: input.startedOn ?? dayKey(new Date(), user.timeZone),
      dueOn: input.dueOn ?? null,
    })
    .returning();
  return NextResponse.json({ loan }, { status: 201 });
});
