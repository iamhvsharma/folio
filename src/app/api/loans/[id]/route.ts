import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, HttpError, route } from "@/lib/api";
import { dayKey } from "@/lib/stats";
import { getUser } from "@/lib/user";

type Ctx = { params: Promise<{ id: string }> };

const Patch = z.object({ returned: z.boolean() });

export const PATCH = route(async (req: Request, { params }: Ctx) => {
  const user = await getUser();
  const { id } = await params;
  const input = await body(req, Patch);
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Loan not found");
  const [loan] = await db
    .update(schema.loans)
    .set({ returnedOn: input.returned ? dayKey(new Date(), user.timeZone) : null })
    .where(and(eq(schema.loans.id, id), eq(schema.loans.userId, user.id)))
    .returning();
  if (!loan) throw new HttpError(404, "Loan not found");
  return NextResponse.json({ loan });
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  const user = await getUser();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Loan not found");
  const deleted = await db
    .delete(schema.loans)
    .where(and(eq(schema.loans.id, id), eq(schema.loans.userId, user.id)))
    .returning({ id: schema.loans.id });
  if (!deleted.length) throw new HttpError(404, "Loan not found");
  return new NextResponse(null, { status: 204 });
});
