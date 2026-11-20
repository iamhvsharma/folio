import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { body, route, shelfSchema } from "@/lib/api";
import { addBookToLibrary, formatSchema } from "@/lib/library";
import { getUser } from "@/lib/user";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}/, "Use YYYY-MM-DD dates")
  .refine((s) => !Number.isNaN(Date.parse(s)), "Invalid date");

const Row = z.object({
  title: z.string().trim().min(1).max(500),
  authors: z.string().trim().max(500).optional(),
  isbn: z
    .string()
    .regex(/^(\d{9}[\dX]|\d{13})$/)
    .nullish(),
  pageCount: z.number().int().positive().max(20000).nullish(),
  publishedYear: z.number().int().min(-3000).max(3000).nullish(),
  status: shelfSchema,
  rating: z.number().int().min(1).max(5).nullish(),
  format: formatSchema.optional(),
  finishedAt: isoDate.nullish(),
  startedAt: isoDate.nullish(),
});

const Batch = z.object({ rows: z.array(Row).min(1).max(200) });

export const POST = route(async (req: Request) => {
  const user = await getUser();
  const { rows } = await body(req, Batch);

  await db.transaction(async (tx) => {
    for (const r of rows) {
      await addBookToLibrary(
        user.id,
        {
          olKey: r.isbn ? `isbn:${r.isbn}` : `manual:${crypto.randomUUID()}`,
          createdBy: r.isbn ? null : user.id,
          title: r.title,
          authors: r.authors || "Unknown author",
          isbn: r.isbn ?? null,
          coverUrl: r.isbn ? `https://covers.openlibrary.org/b/isbn/${r.isbn}-M.jpg?default=false` : null,
          pageCount: r.pageCount ?? null,
          publishedYear: r.publishedYear ?? null,
          status: r.status,
          format: r.format,
          rating: r.rating ?? null,
          // No start date: use the finish date so a past read doesn't look like it started today.
          startedAt: r.startedAt ? new Date(r.startedAt) : r.finishedAt ? new Date(r.finishedAt) : null,
          finishedAt: r.finishedAt ? new Date(r.finishedAt) : null,
        },
        tx,
      );
    }
  });

  return NextResponse.json({ imported: rows.length, skipped: 0 });
});
