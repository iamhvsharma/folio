import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, route } from "@/lib/api";
import { findOwnedBook, ownedCollection } from "@/lib/library";
import { getUser } from "@/lib/user";

const Membership = z.object({ userBookId: z.uuid(), member: z.boolean() });

/** Add a book to / remove it from a collection. */
export const PUT = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await getUser();
  const { id } = await params;
  const input = await body(req, Membership);
  await Promise.all([ownedCollection(user.id, id), findOwnedBook(user.id, input.userBookId)]);
  if (input.member) {
    await db.insert(schema.collectionBooks).values({ collectionId: id, userBookId: input.userBookId }).onConflictDoNothing();
  } else {
    await db
      .delete(schema.collectionBooks)
      .where(and(eq(schema.collectionBooks.collectionId, id), eq(schema.collectionBooks.userBookId, input.userBookId)));
  }
  return new NextResponse(null, { status: 204 });
});
