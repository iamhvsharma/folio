import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, route, shelfSchema } from "@/lib/api";
import { getLibrary } from "@/lib/queries";
import { shelfTransition } from "@/lib/shelf";
import { getUser } from "@/lib/user";

export const GET = route(async (req: Request) => {
  const user = await getUser();
  const shelf = shelfSchema.optional().parse(new URL(req.url).searchParams.get("status") ?? undefined);
  return NextResponse.json({ items: await getLibrary(user.id, shelf) });
});

const AddBook = z.object({
  olKey: z.string().regex(/^\/works\/OL\d+W$/),
  title: z.string().trim().min(1).max(500),
  authors: z.string().trim().min(1).max(500),
  coverUrl: z.url().refine((u) => u.startsWith("https://covers.openlibrary.org/")).nullish(),
  pageCount: z.number().int().positive().max(20000).nullish(),
  publishedYear: z.number().int().min(-3000).max(3000).nullish(),
  status: shelfSchema,
});

export const POST = route(async (req: Request) => {
  const user = await getUser();
  const input = await body(req, AddBook);

  const id = await db.transaction(async (tx) => {
    const [book] = await tx
      .insert(schema.books)
      .values({
        olKey: input.olKey,
        title: input.title,
        authors: input.authors,
        coverUrl: input.coverUrl ?? null,
        pageCount: input.pageCount ?? null,
        publishedYear: input.publishedYear ?? null,
      })
      .onConflictDoUpdate({ target: schema.books.olKey, set: { title: sql`excluded.title` } })
      .returning();

    const [existing] = await tx
      .select()
      .from(schema.userBooks)
      .where(and(eq(schema.userBooks.userId, user.id), eq(schema.userBooks.bookId, book.id)));

    const cur = existing ?? { startedAt: null, finishedAt: null, currentPage: 0 };
    const change = { ...shelfTransition(input.status, cur, book.pageCount), updatedAt: new Date() };

    if (existing) {
      await tx.update(schema.userBooks).set(change).where(eq(schema.userBooks.id, existing.id));
      return existing.id;
    }
    const [row] = await tx
      .insert(schema.userBooks)
      .values({ userId: user.id, bookId: book.id, ...change })
      .returning({ id: schema.userBooks.id });
    return row.id;
  });

  return NextResponse.json({ id }, { status: 201 });
});
