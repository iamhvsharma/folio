import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { and, eq, inArray } from "drizzle-orm";
import { ChevronRight } from "lucide-react";
import { db, schema } from "@/db";
import { searchOpenLibrary, type SearchBook } from "@/lib/openlibrary";
import { getReadingList } from "@/lib/reading-lists";
import { getUser } from "@/lib/user";
import { ResultRow } from "../../result-row";

export async function generateMetadata({ params }: PageProps<"/discover/lists/[slug]">): Promise<Metadata> {
  const list = getReadingList((await params).slug);
  return { title: list?.title ?? "Reading list" };
}

export default function ReadingListPage({ params }: PageProps<"/discover/lists/[slug]">) {
  return (
    <Suspense fallback={<div className="h-[60vh] animate-pulse rounded-xl bg-muted" />}>
      <ReadingList params={params} />
    </Suspense>
  );
}

async function ReadingList({ params }: Pick<PageProps<"/discover/lists/[slug]">, "params">) {
  const list = getReadingList((await params).slug);
  if (!list) notFound();
  return (
    <div className="rise">
      <nav className="flex items-center gap-1.5 text-[13px] text-muted-foreground" aria-label="Breadcrumb">
        <Link href="/discover" className="hover:text-foreground">
          Discover
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-foreground">Reading lists</span>
      </nav>
      <h1 className="mt-4 font-serif text-[30px] tracking-tight md:text-[36px]">{list.title}</h1>
      <p className="mt-1 text-muted-foreground">{list.blurb}</p>
      <Suspense
        fallback={
          <div className="mt-6 divide-y divide-border" aria-busy="true">
            {list.books.map((b) => (
              <div key={b.title} className="flex animate-pulse items-center gap-4 py-4">
                <div className="h-[72px] w-12 rounded-[3px] bg-muted" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-1/2 rounded bg-muted" />
                  <div className="h-3 w-1/3 rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        }
      >
        <ListBooks books={list.books} />
      </Suspense>
    </div>
  );
}

async function ListBooks({ books }: { books: { title: string; author: string }[] }) {
  // Top catalog match per book; searches are cached for a day.
  const matches = await Promise.all(
    books.map((b) =>
      searchOpenLibrary(`${b.title} ${b.author}`.toLowerCase())
        .then((r) => r[0] ?? null)
        .catch(() => null),
    ),
  );
  const found = matches.filter((m): m is SearchBook => !!m);

  const user = await getUser();
  const keys = found.map((f) => f.olKey);
  const owned = keys.length
    ? await db
        .select({ olKey: schema.books.olKey, id: schema.userBooks.id, status: schema.userBooks.status })
        .from(schema.userBooks)
        .innerJoin(schema.books, eq(schema.books.id, schema.userBooks.bookId))
        .where(and(eq(schema.userBooks.userId, user.id), inArray(schema.books.olKey, keys)))
    : [];
  const byKey = new Map(owned.map((o) => [o.olKey, o]));

  if (!found.length) return <p className="mt-8 text-muted-foreground">The catalogs aren&apos;t responding right now. Try again in a moment.</p>;
  return (
    <ul className="mt-6 divide-y divide-border">
      {found.map((r) => (
        <ResultRow key={r.olKey} r={{ ...r, userBookId: byKey.get(r.olKey)?.id ?? null, shelf: byKey.get(r.olKey)?.status ?? null }} />
      ))}
    </ul>
  );
}
