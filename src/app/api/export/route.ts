import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { route } from "@/lib/api";
import { toCsv } from "@/lib/csv";
import { dayKey } from "@/lib/stats";
import { getUser } from "@/lib/user";

const SHELF = { finished: "read", reading: "currently-reading", want: "to-read" } as const;

export const GET = route(async () => {
  const user = await getUser();
  const { userBooks: ub, books: b } = schema;
  const rows = await db
    .select({
      title: b.title,
      authors: b.authors,
      isbn: b.isbn,
      pageCount: b.pageCount,
      publishedYear: b.publishedYear,
      format: ub.format,
      status: ub.status,
      rating: ub.rating,
      currentPage: ub.currentPage,
      total: ub.total,
      location: ub.location,
      owned: ub.owned,
      createdAt: ub.createdAt,
      startedAt: ub.startedAt,
      finishedAt: ub.finishedAt,
    })
    .from(ub)
    .innerJoin(b, eq(b.id, ub.bookId))
    .where(eq(ub.userId, user.id))
    .orderBy(asc(b.title));

  const day = (d: Date | null) => (d ? dayKey(d, user.timeZone) : "");
  const csv = toCsv([
    ["Title", "Author", "ISBN", "Format", "Shelf", "My Rating", "Pages", "Current progress", "Year Published", "Date Added", "Date Started", "Date Finished", "Location", "Owned"],
    ...rows.map((r) => [
      r.title,
      r.authors,
      r.isbn ?? "",
      r.format,
      SHELF[r.status],
      r.rating ?? "",
      r.pageCount ?? r.total ?? "",
      r.currentPage,
      r.publishedYear ?? "",
      day(r.createdAt),
      day(r.startedAt),
      day(r.finishedAt),
      r.location ?? "",
      r.owned ? "yes" : "no",
    ]),
  ]);

  const today = dayKey(new Date(), user.timeZone);
  return new Response("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="folio-library-${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
