import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { route } from "@/lib/api";
import { findOwnedBook } from "@/lib/library";
import { getUser } from "@/lib/user";

/** Totals for one book: used by the "Finished!" moment. */
export const GET = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await getUser();
  const { id } = await params;
  const { ub } = await findOwnedBook(user.id, id);
  const [[book], [totals]] = await Promise.all([
    db.select({ title: schema.books.title, authors: schema.books.authors, coverUrl: schema.books.coverUrl }).from(schema.books).where(eq(schema.books.id, ub.bookId)),
    db
      .select({
        minutes: sql<number>`coalesce(sum(${schema.readingSessions.minutes}), 0)::int`,
        sessions: sql<number>`count(*)::int`,
        // Progress in the book's current unit only, so a format switch doesn't mix units.
        units: sql<number>`coalesce(sum(greatest(${schema.readingSessions.endPage} - ${schema.readingSessions.startPage}, 0)) filter (where ${schema.readingSessions.format} = ${ub.format}), 0)::int`,
      })
      .from(schema.readingSessions)
      .where(and(eq(schema.readingSessions.userBookId, id), eq(schema.readingSessions.userId, user.id))),
  ]);
  return NextResponse.json({
    ...book,
    format: ub.format,
    startedAt: ub.startedAt,
    finishedAt: ub.finishedAt,
    rating: ub.rating,
    review: ub.review,
    minutes: totals.minutes,
    sessions: totals.sessions,
    units: totals.units,
  });
});
