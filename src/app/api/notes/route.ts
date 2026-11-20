import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { XP } from "@/lib/achievements";
import { body, HttpError, route } from "@/lib/api";
import { tryCheckProgress } from "@/lib/progress";
import { getUser } from "@/lib/user";

const NewNote = z.object({
  userBookId: z.uuid(),
  kind: z.enum(["note", "quote"]),
  body: z.string().trim().min(1, "Write something first").max(4000),
  page: z.number().int().min(0).max(20000).nullish(),
});

export const POST = route(async (req: Request) => {
  const user = await getUser();
  const input = await body(req, NewNote);
  const [owned] = await db
    .select({ id: schema.userBooks.id })
    .from(schema.userBooks)
    .where(and(eq(schema.userBooks.id, input.userBookId), eq(schema.userBooks.userId, user.id)));
  if (!owned) throw new HttpError(404, "Book not found");

  const [note] = await db
    .insert(schema.notes)
    .values({ userBookId: input.userBookId, kind: input.kind, body: input.body, page: input.page ?? null })
    .returning();
  const progress = await tryCheckProgress(user, XP.note);
  return NextResponse.json({ note, progress }, { status: 201 });
});
