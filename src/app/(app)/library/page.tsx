import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeftRight, FolderOpen, LayoutGrid, List, MapPin, Plus, Search } from "lucide-react";
import { Cover } from "@/components/cover";
import { Stars } from "@/components/ui";
import { getActiveLoans, getCollections, getLibrary, getShelfCounts, type SortKey } from "@/lib/queries";
import { getUser } from "@/lib/user";
import type { Shelf } from "@/db/schema";
import { CollectionHeader } from "./collection-header";
import { SortMenu } from "./sort-menu";

export const metadata: Metadata = { title: "Library" };

const SHELVES: { key: Shelf; label: string }[] = [
  { key: "reading", label: "Reading" },
  { key: "want", label: "Want to read" },
  { key: "finished", label: "Finished" },
];
const SORTS: SortKey[] = ["updated", "finished", "rating", "title", "author"];

const EMPTY: Record<Shelf, { title: string; body: string }> = {
  reading: { title: "Nothing on the go", body: "Move a book to “Reading now” and it gets a progress bar, a pace, and a spot on your Today screen." },
  want: { title: "Nothing on this shelf yet", body: "Save books you're curious about here, so you know what to pick up next." },
  finished: { title: "Your finished shelf is waiting", body: "Every book you finish lands here, with your rating. The first one is the best feeling." },
};

export default function LibraryPage({ searchParams }: PageProps<"/library">) {
  return (
    <div className="rise">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-[30px] tracking-tight md:text-[36px]">Library</h1>
        <Link href="/discover" className="btn btn-primary">
          <Plus className="h-4 w-4" />
          Add book
        </Link>
      </div>
      <Suspense fallback={<div className="mt-6 h-72 animate-pulse rounded-xl bg-muted" />}>
        <Shelves searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Shelves({ searchParams }: { searchParams: PageProps<"/library">["searchParams"] }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const shelf: Shelf = SHELVES.some((s) => s.key === one(sp.shelf)) ? (one(sp.shelf) as Shelf) : "reading";
  const view = one(sp.view) === "list" ? "list" : "grid";
  const sort: SortKey = SORTS.includes(one(sp.sort) as SortKey) ? (one(sp.sort) as SortKey) : shelf === "finished" ? "finished" : "updated";

  const user = await getUser();
  const [allCollections, loans, counts] = await Promise.all([getCollections(user.id), getActiveLoans(user.id), getShelfCounts(user.id)]);
  const collection = allCollections.find((c) => c.id === one(sp.collection)) ?? null;
  const items = await getLibrary(user.id, collection ? undefined : shelf, sort, collection?.id);
  const href = (p: Record<string, string>) =>
    `/library?${new URLSearchParams({ ...(collection ? { collection: collection.id } : { shelf }), view, sort, ...p })}`;

  return (
    <>
      {(allCollections.length > 0 || loans.length > 0) && (
        <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-1">
          {allCollections.map((c) => (
            <Link
              key={c.id}
              href={`/library?collection=${c.id}&view=${view}`}
              aria-current={collection?.id === c.id ? "page" : undefined}
              className={`chip h-8 shrink-0 gap-1.5 px-3 text-[12.5px] ${collection?.id === c.id ? "border-primary bg-primary/10 text-primary" : ""}`}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              {c.name}
              <span className="text-muted-foreground tabular">{c.count}</span>
            </Link>
          ))}
          {loans.length > 0 && (
            <Link href="/loans" className="chip h-8 shrink-0 gap-1.5 px-3 text-[12.5px]">
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Loans
              <span className="text-muted-foreground tabular">{loans.length}</span>
            </Link>
          )}
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        {collection ? (
          <CollectionHeader id={collection.id} name={collection.name} count={items.length} shareToken={collection.shareToken} />
        ) : (
          <div className="no-scrollbar max-w-full overflow-x-auto">
            <div className="tabs" role="tablist" aria-label="Shelves">
              {SHELVES.map((s) => (
                <Link key={s.key} href={href({ shelf: s.key, sort: "" })} role="tab" aria-selected={s.key === shelf} className="tab">
                  {s.label} <span className="count">{counts[s.key]}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
        <div className="flex items-center gap-2">
          <SortMenu current={sort} hrefs={Object.fromEntries(SORTS.map((s) => [s, href({ sort: s })])) as Record<SortKey, string>} />
          <div className="flex rounded-md border border-input bg-card p-0.5" role="group" aria-label="View">
            <Link href={href({ view: "grid" })} aria-pressed={view === "grid"} aria-label="Grid view" className={`grid h-7 w-8 place-items-center rounded-[5px] ${view === "grid" ? "bg-secondary" : "text-muted-foreground"}`}>
              <LayoutGrid className="h-4 w-4" />
            </Link>
            <Link href={href({ view: "list" })} aria-pressed={view === "list"} aria-label="List view" className={`grid h-7 w-8 place-items-center rounded-[5px] ${view === "list" ? "bg-secondary" : "text-muted-foreground"}`}>
              <List className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="mt-8 grid place-items-center rounded-xl border border-border px-6 py-14 text-center">
          <div className="max-w-xs">
            <div className="mx-auto flex h-20 items-end justify-center gap-1.5" aria-hidden="true">
              <span className="h-12 w-4 rounded-sm border border-dashed border-input" />
              <span className="h-16 w-5 rounded-sm border border-dashed border-input" />
              <span className="h-14 w-4 -rotate-6 rounded-sm border border-dashed border-primary/60 bg-primary/5" />
            </div>
            <h3 className="mt-5 font-serif text-[22px] tracking-tight">{collection ? "This collection is empty" : EMPTY[shelf].title}</h3>
            <p className="mt-2 text-muted-foreground">
              {collection ? "Open any book and use “Add to collection” to put it here." : EMPTY[shelf].body}
            </p>
            <Link href="/discover" className="btn btn-primary mt-5">
              <Search className="h-4 w-4" />
              Find a book
            </Link>
          </div>
        </div>
      ) : view === "grid" ? (
        <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {items.map((b) => {
            const pct = b.progressTotal ? Math.round((b.currentPage / b.progressTotal) * 100) : null;
            return (
              <Link key={b.id} href={`/books/${b.id}`} className="group min-w-0">
                <div className="relative">
                  <Cover title={b.title} authors={b.authors} coverUrl={b.coverUrl} className="w-full transition-transform duration-300 group-hover:-translate-y-1" />
                  {(b.format !== "paper" || !b.owned) && (
                    <span className="absolute bottom-2 left-2 rounded bg-background/90 px-1.5 py-0.5 text-[10.5px] font-medium shadow-sm">
                      {b.format === "audio" ? "Audiobook" : b.format === "ebook" ? "E-book" : "Borrowed"}
                    </span>
                  )}
                </div>
                <p className="mt-3 line-clamp-2 font-serif text-[16px] leading-tight">{b.title}</p>
                <p className="mt-0.5 truncate text-[12.5px] text-muted-foreground">{b.authors}</p>
                {b.status === "finished" ? (
                  <div className="mt-1.5">
                    <Stars value={b.rating} size="h-3.5 w-3.5" />
                  </div>
                ) : b.status === "reading" && pct !== null ? (
                  <div className="mt-2 flex items-center gap-2">
                    <div className="bar">
                      <span style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-[11.5px] text-muted-foreground tabular">{pct}%</span>
                  </div>
                ) : null}
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="mt-6 divide-y divide-border rounded-xl border border-border bg-card px-4 md:px-5">
          {items.map((b) => {
            const pct = b.progressTotal ? Math.round((b.currentPage / b.progressTotal) * 100) : null;
            return (
              <Link key={b.id} href={`/books/${b.id}`} className="flex items-center gap-4 py-3">
                <Cover title={b.title} authors={b.authors} coverUrl={b.coverUrl} className="w-10" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{b.title}</p>
                  <p className="truncate text-[12.5px] text-muted-foreground">
                    {b.authors}
                    {b.location && (
                      <span className="ml-2 inline-flex items-center gap-0.5">
                        <MapPin className="inline h-3 w-3" />
                        {b.location}
                      </span>
                    )}
                  </p>
                </div>
                {b.status === "finished" ? (
                  <Stars value={b.rating} size="h-3.5 w-3.5" />
                ) : pct !== null && b.status === "reading" ? (
                  <>
                    <div className="hidden w-36 sm:block">
                      <div className="bar">
                        <span style={{ width: `${pct}%` }} />
                      </div>
                      <p className="mt-1 text-right text-[11.5px] text-muted-foreground tabular">
                        {b.currentPage} / {b.progressTotal}
                        {b.format === "ebook" ? "%" : b.format === "audio" ? " min" : ""}
                      </p>
                    </div>
                    <span className="badge badge-reading">{pct}%</span>
                  </>
                ) : b.progressTotal && b.format === "paper" ? (
                  <span className="text-[12px] text-muted-foreground tabular">{b.progressTotal} pp</span>
                ) : null}
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
