import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { Cover } from "@/components/cover";
import { Stars } from "@/components/ui";
import { SHELF_LABEL } from "@/lib/shelf";
import { PublicShell } from "../../shell";

export const metadata: Metadata = { title: "Shared collection", robots: { index: false, follow: false } };

export default function SharedCollectionPage({ params }: PageProps<"/s/c/[token]">) {
  return (
    <PublicShell>
      <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-muted" />}>
        <SharedCollection params={params} />
      </Suspense>
    </PublicShell>
  );
}

async function SharedCollection({ params }: Pick<PageProps<"/s/c/[token]">, "params">) {
  const { token } = await params;
  if (!/^[\w-]{10,40}$/.test(token)) notFound();
  const [c] = await db.select().from(schema.collections).where(eq(schema.collections.shareToken, token));
  if (!c) notFound();

  const items = await db
    .select({
      id: schema.userBooks.id,
      status: schema.userBooks.status,
      rating: schema.userBooks.rating,
      title: schema.books.title,
      authors: schema.books.authors,
      coverUrl: schema.books.coverUrl,
    })
    .from(schema.collectionBooks)
    .innerJoin(schema.userBooks, eq(schema.userBooks.id, schema.collectionBooks.userBookId))
    .innerJoin(schema.books, eq(schema.books.id, schema.userBooks.bookId))
    .where(eq(schema.collectionBooks.collectionId, c.id))
    .orderBy(asc(schema.books.title));

  return (
    <div className="rise">
      <p className="label">A Folio collection</p>
      <h1 className="mt-2 font-serif text-[36px] leading-tight tracking-tight md:text-[44px]">{c.name}</h1>
      <p className="mt-1 text-muted-foreground tabular">
        {items.length} book{items.length === 1 ? "" : "s"}
      </p>
      {items.length === 0 ? (
        <p className="mt-10 text-muted-foreground">Nothing here yet.</p>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4">
          {items.map((b) => (
            <div key={b.id} className="min-w-0">
              <Cover title={b.title} authors={b.authors} coverUrl={b.coverUrl} className="w-full" />
              <p className="mt-3 line-clamp-2 font-serif text-[16px] leading-tight">{b.title}</p>
              <p className="mt-0.5 truncate text-[12.5px] text-muted-foreground">{b.authors}</p>
              {b.status === "finished" && b.rating ? (
                <div className="mt-1.5">
                  <Stars value={b.rating} size="h-3.5 w-3.5" />
                </div>
              ) : (
                <p className="mt-1 text-[11.5px] text-muted-foreground">{SHELF_LABEL[b.status]}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
