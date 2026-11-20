import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, HttpError, route, shelfSchema } from "@/lib/api";
import { shelfTransition } from "@/lib/shelf";
import { getUser } from "@/lib/user";

type Ctx = { params: Promise<{ id: string }> };

async function findOwned(userId: string, id: string) {
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Book not found");
  const [row] = await db
    .select({ ub: schema.userBooks, pageCount: schema.books.pageCount })
    .from(schema.userBooks)
    .innerJoin(schema.books, eq(schema.books.id, schema.userBooks.bookId))
    .where(and(eq(schema.userBooks.id, id), eq(schema.userBooks.userId, userId)));
  if (!row) throw new HttpError(404, "Book not found");
  return row;
}

const Patch = z
  .object({
    status: shelfSchema.optional(),
    currentPage: z.number().int().min(0).max(20000).optional(),
    rating: z.number().int().min(1).max(5).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const PATCH = route(async (req: Request, { params }: Ctx) => {
  const user = await getUser();
  const { id } = await params;
  const input = await body(req, Patch);
  const { ub, pageCount } = await findOwned(user.id, id);

  const set: Partial<typeof schema.userBooks.$inferInsert> = { updatedAt: new Date() };
  if (input.currentPage !== undefined) set.currentPage = pageCount ? Math.min(input.currentPage, pageCount) : input.currentPage;
  if (input.rating !== undefined) set.rating = input.rating;
  if (input.status && input.status !== ub.status) {
    Object.assign(set, shelfTransition(input.status, { ...ub, currentPage: set.currentPage ?? ub.currentPage }, pageCount));
  } else if (input.currentPage !== undefined && ub.status === "want" && input.currentPage > 0) {
    // Logging a page on an unstarted book means you've started it.
    Object.assign(set, shelfTransition("reading", ub, pageCount), { currentPage: set.currentPage });
  }

  const [updated] = await db.update(schema.userBooks).set(set).where(eq(schema.userBooks.id, id)).returning();
  return NextResponse.json({ item: updated });
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  const user = await getUser();
  const { id } = await params;
  await findOwned(user.id, id);
  await db.delete(schema.userBooks).where(eq(schema.userBooks.id, id));
  return new NextResponse(null, { status: 204 });
});
