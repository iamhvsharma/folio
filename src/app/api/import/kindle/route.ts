import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { body, route } from "@/lib/api";
import { addBookToLibrary } from "@/lib/library";
import { getUser } from "@/lib/user";

const Clip = z.object({
  kind: z.enum(["quote", "note"]),
  body: z.string().trim().min(1).max(4000),
  page: z.number().int().min(0).max(20000).nullish(),
});

const KindleImport = z.object({
  books: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(500),
        authors: z.string().trim().min(1).max(500),
        clips: z.array(Clip).min(1).max(3000),
      }),
    )
    .min(1)
    .max(25),
});

/**
 * Attaches Kindle highlights/notes to the reader's books. A book is matched by title
 * (case-insensitive) or added to "Want to read". Clips already saved on that book are skipped.
 */
export const POST = route(async (req: Request) => {
  const user = await getUser();
  const input = await body(req, KindleImport);

  const results = await db.transaction(async (tx) => {
    const out: { title: string; userBookId: string; created: boolean; added: number; skipped: number }[] = [];
    for (const b of input.books) {
      const [existing] = await tx
        .select({ id: schema.userBooks.id })
        .from(schema.userBooks)
        .innerJoin(schema.books, eq(schema.books.id, schema.userBooks.bookId))
        .where(and(eq(schema.userBooks.userId, user.id), sql`lower(${schema.books.title}) = lower(${b.title})`))
        .limit(1);

      const userBookId =
        existing?.id ??
        (await addBookToLibrary(
          user.id,
          { olKey: `manual:${crypto.randomUUID()}`, title: b.title, authors: b.authors, createdBy: user.id, status: "want" },
          tx,
        ));

      const saved = await tx
        .select({ kind: schema.notes.kind, body: schema.notes.body })
        .from(schema.notes)
        .where(eq(schema.notes.userBookId, userBookId));
      const have = new Set(saved.map((n) => `${n.kind}\u0000${n.body.trim()}`));

      const fresh = b.clips.filter((c) => {
        const k = `${c.kind}\u0000${c.body}`;
        if (have.has(k)) return false;
        have.add(k);
        return true;
      });
      if (fresh.length) {
        await tx.insert(schema.notes).values(fresh.map((c) => ({ userBookId, kind: c.kind, body: c.body, page: c.page ?? null })));
      }
      out.push({ title: b.title, userBookId, created: !existing, added: fresh.length, skipped: b.clips.length - fresh.length });
    }
    return out;
  });

  return NextResponse.json({ books: results });
});
