import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { route, HttpError } from "@/lib/api";
import { searchOpenLibrary } from "@/lib/openlibrary";
import { getUser } from "@/lib/user";

export const GET = route(async (req: Request) => {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json({ results: [] });
  if (q.length > 120) throw new HttpError(400, "Search is too long");

  const user = await getUser();
  let results;
  try {
    results = await searchOpenLibrary(q.toLowerCase());
  } catch {
    throw new HttpError(502, "The book catalogs aren't responding. Try again in a moment.");
  }

  // Mark books already on one of the reader's shelves.
  const keys = results.map((r) => r.olKey);
  const owned = keys.length
    ? await db
        .select({ olKey: schema.books.olKey, id: schema.userBooks.id, status: schema.userBooks.status })
        .from(schema.userBooks)
        .innerJoin(schema.books, eq(schema.books.id, schema.userBooks.bookId))
        .where(and(eq(schema.userBooks.userId, user.id), inArray(schema.books.olKey, keys)))
    : [];
  const byKey = new Map(owned.map((o) => [o.olKey, o]));

  return NextResponse.json({
    results: results.map((r) => ({ ...r, userBookId: byKey.get(r.olKey)?.id ?? null, shelf: byKey.get(r.olKey)?.status ?? null })),
  });
});
