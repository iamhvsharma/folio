import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { and, desc, eq } from "drizzle-orm";
import { Quote } from "lucide-react";
import { db, schema } from "@/db";
import { Cover } from "@/components/cover";
import { Stars } from "@/components/ui";
import { effectiveTotal } from "@/lib/library";
import { SHELF_LABEL } from "@/lib/shelf";
import { PublicShell } from "../../shell";

export const metadata: Metadata = { title: "Shared book", robots: { index: false, follow: false } };

export default function SharedBookPage({ params }: PageProps<"/s/b/[token]">) {
  return (
    <PublicShell>
      <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-muted" />}>
        <SharedBook params={params} />
      </Suspense>
    </PublicShell>
  );
}

async function SharedBook({ params }: Pick<PageProps<"/s/b/[token]">, "params">) {
  const { token } = await params;
  if (!/^[\w-]{10,40}$/.test(token)) notFound();
  const [b] = await db
    .select({
      id: schema.userBooks.id,
      status: schema.userBooks.status,
      format: schema.userBooks.format,
      currentPage: schema.userBooks.currentPage,
      total: schema.userBooks.total,
      rating: schema.userBooks.rating,
      title: schema.books.title,
      authors: schema.books.authors,
      coverUrl: schema.books.coverUrl,
      pageCount: schema.books.pageCount,
      publishedYear: schema.books.publishedYear,
    })
    .from(schema.userBooks)
    .innerJoin(schema.books, eq(schema.books.id, schema.userBooks.bookId))
    .where(eq(schema.userBooks.shareToken, token));
  if (!b) notFound();

  // Only quotes are shared; private notes stay private.
  const quotes = await db
    .select({ id: schema.notes.id, body: schema.notes.body, page: schema.notes.page })
    .from(schema.notes)
    .where(and(eq(schema.notes.userBookId, b.id), eq(schema.notes.kind, "quote")))
    .orderBy(desc(schema.notes.createdAt));

  const total = effectiveTotal(b.format, b.total, b.pageCount);
  const pct = total && b.status === "reading" ? Math.round((b.currentPage / total) * 100) : null;

  return (
    <div className="rise">
      <div className="flex flex-col gap-8 sm:flex-row">
        <Cover title={b.title} authors={b.authors} coverUrl={b.coverUrl} className="w-40 shrink-0" />
        <div className="min-w-0">
          <span className={`badge ${b.status === "finished" ? "badge-finished" : b.status === "reading" ? "badge-reading" : "badge-want"}`}>{SHELF_LABEL[b.status]}</span>
          <h1 className="mt-3 font-serif text-[36px] leading-[1.05] tracking-tight md:text-[44px]">{b.title}</h1>
          <p className="mt-1 text-[16px] text-muted-foreground">
            {b.authors}
            {b.publishedYear ? ` · ${b.publishedYear}` : ""}
          </p>
          {b.rating && (
            <div className="mt-4">
              <Stars value={b.rating} />
            </div>
          )}
          {pct !== null && (
            <div className="mt-5 max-w-xs">
              <div className="bar">
                <span style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-1.5 text-[13px] text-muted-foreground tabular">{pct}% read</p>
            </div>
          )}
        </div>
      </div>
      {quotes.length > 0 && (
        <section className="mt-12">
          <h2 className="font-serif text-[22px] tracking-tight">Favorite lines</h2>
          <div className="mt-4 flex flex-col gap-3">
            {quotes.map((q) => (
              <figure key={q.id} className="rounded-xl border border-border bg-card p-5">
                <Quote className="h-4 w-4 fill-primary/70 text-primary/70" />
                <blockquote className="mt-2 whitespace-pre-line font-serif text-[19px] italic leading-snug">“{q.body}”</blockquote>
                {q.page != null && <figcaption className="mt-3 text-[12px] text-muted-foreground tabular">p. {q.page}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
