import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, HttpError, route } from "@/lib/api";
import { addBookToLibrary } from "@/lib/library";
import { getUser } from "@/lib/user";

const Join = z.object({ token: z.string().regex(/^[\w-]{10,40}$/, "That invite link isn't valid") });

export const POST = route(async (req: Request) => {
  const user = await getUser();
  const { token } = await body(req, Join);
  const [c] = await db.select().from(schema.challenges).where(eq(schema.challenges.inviteToken, token));
  if (!c) throw new HttpError(404, "That invite link isn't valid anymore");

  await db.transaction(async (tx) => {
    await tx.insert(schema.challengeMembers).values({ challengeId: c.id, userId: user.id }).onConflictDoNothing();
    if (c.kind !== "book" || !c.bookId) return;

    // Buddy read: put the book on the joiner's Reading shelf, unless they're already reading or finished it.
    const [book] = await tx.select().from(schema.books).where(eq(schema.books.id, c.bookId));
    const [own] = await tx
      .select({ status: schema.userBooks.status })
      .from(schema.userBooks)
      .where(and(eq(schema.userBooks.userId, user.id), eq(schema.userBooks.bookId, c.bookId)));
    if (book && (!own || own.status === "want")) {
      await addBookToLibrary(
        user.id,
        { olKey: book.olKey, title: book.title, authors: book.authors, coverUrl: book.coverUrl, pageCount: book.pageCount, status: "reading" },
        tx,
      );
    }
  });
  return NextResponse.json({ id: c.id });
});
