import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import type { BookFormat, Shelf } from "@/db/schema";
import { HttpError } from "./api";
import { shelfTransition } from "./shelf";

/** Catalog source keys: Open Library work, Google Books volume, or bare ISBN (imports). Manual keys are server-made. */
export const catalogKeySchema = z
  .string()
  .regex(/^(\/works\/OL\d+W|gb:[\w-]{4,40}|isbn:(\d{9}[\dX]|\d{13}))$/, "Unknown book source");

const COVER_HOSTS = ["https://covers.openlibrary.org/", "https://books.google.com/", "https://books.googleusercontent.com/"];
export const coverUrlSchema = z.url().refine((u) => COVER_HOSTS.some((h) => u.startsWith(h)), "Cover must come from Open Library or Google Books");

export const formatSchema = z.enum(["paper", "ebook", "audio"]);

/** Total progress in the format's unit (pages / percent / minutes), or null when unknown. */
export function effectiveTotal(format: BookFormat, total: number | null, pageCount: number | null): number | null {
  if (total) return total;
  if (format === "ebook") return 100;
  if (format === "paper") return pageCount;
  return null;
}

export const UNIT: Record<BookFormat, { short: string; long: string; plural: string }> = {
  paper: { short: "p.", long: "page", plural: "pages" },
  ebook: { short: "%", long: "percent", plural: "percent" },
  audio: { short: "min", long: "minute", plural: "minutes" },
};

export type NewLibraryBook = {
  olKey: string;
  title: string;
  authors: string;
  coverUrl?: string | null;
  pageCount?: number | null;
  publishedYear?: number | null;
  isbn?: string | null;
  createdBy?: string | null;
  status: Shelf;
  format?: BookFormat;
  total?: number | null;
  rating?: number | null;
  startedAt?: Date | null;
  finishedAt?: Date | null;
};

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Upserts the catalog book and the reader's copy. Adding a book that's already in the
 * library moves it to `status` (and fills empty fields) instead of duplicating it. Returns the user_book id.
 */
export async function addBookToLibrary(userId: string, b: NewLibraryBook, tx?: Tx): Promise<string> {
  const run = async (t: Tx) => {
    const [book] = await t
      .insert(schema.books)
      .values({
        olKey: b.olKey,
        title: b.title,
        authors: b.authors,
        coverUrl: b.coverUrl ?? null,
        pageCount: b.pageCount ?? null,
        publishedYear: b.publishedYear ?? null,
        isbn: b.isbn ?? null,
        createdBy: b.createdBy ?? null,
      })
      .onConflictDoUpdate({
        target: schema.books.olKey,
        set: {
          coverUrl: sql`coalesce(${schema.books.coverUrl}, excluded.cover_url)`,
          pageCount: sql`coalesce(${schema.books.pageCount}, excluded.page_count)`,
        },
      })
      .returning();

    const [existing] = await t
      .select()
      .from(schema.userBooks)
      .where(and(eq(schema.userBooks.userId, userId), eq(schema.userBooks.bookId, book.id)));

    const cur = existing ?? { startedAt: b.startedAt ?? null, finishedAt: b.finishedAt ?? null, currentPage: 0 };
    const format = existing?.format ?? b.format ?? "paper";
    const total = existing?.total ?? b.total ?? null;
    const change = {
      ...shelfTransition(b.status, cur, effectiveTotal(format, total, book.pageCount)),
      updatedAt: new Date(),
      ...(b.rating ? { rating: existing?.rating ?? b.rating } : {}),
    };

    if (existing) {
      await t.update(schema.userBooks).set(change).where(eq(schema.userBooks.id, existing.id));
      return existing.id;
    }
    const [row] = await t
      .insert(schema.userBooks)
      .values({ userId, bookId: book.id, format, total, ...change })
      .returning({ id: schema.userBooks.id });
    return row.id;
  };
  return tx ? run(tx) : db.transaction(run);
}

/** The reader's copy of a book plus its catalog page count; 404s for other readers' books. */
export async function findOwnedBook(userId: string, id: string) {
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Book not found");
  const [row] = await db
    .select({ ub: schema.userBooks, pageCount: schema.books.pageCount })
    .from(schema.userBooks)
    .innerJoin(schema.books, eq(schema.books.id, schema.userBooks.bookId))
    .where(and(eq(schema.userBooks.id, id), eq(schema.userBooks.userId, userId)));
  if (!row) throw new HttpError(404, "Book not found");
  return row;
}


/** A collection owned by the reader; 404s otherwise. */
export async function ownedCollection(userId: string, id: string) {
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Collection not found");
  const [c] = await db
    .select()
    .from(schema.collections)
    .where(and(eq(schema.collections.id, id), eq(schema.collections.userId, userId)));
  if (!c) throw new HttpError(404, "Collection not found");
  return c;
}

