import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { HttpError, route } from "@/lib/api";
import { getUser } from "@/lib/user";

export const DELETE = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await getUser();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Note not found");

  const mine = db.select({ id: schema.userBooks.id }).from(schema.userBooks).where(eq(schema.userBooks.userId, user.id));
  const deleted = await db
    .delete(schema.notes)
    .where(and(eq(schema.notes.id, id), inArray(schema.notes.userBookId, mine)))
    .returning({ id: schema.notes.id });
  if (!deleted.length) throw new HttpError(404, "Note not found");
  return new NextResponse(null, { status: 204 });
});
