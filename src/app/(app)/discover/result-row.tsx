"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, ChevronDown, Plus } from "lucide-react";
import { toast } from "sonner";
import { Cover } from "@/components/cover";
import { Menu } from "@/components/ui";
import { track } from "@/lib/analytics";
import { api } from "@/lib/client";
import { SHELF_LABEL } from "@/lib/shelf";
import type { Shelf } from "@/db/schema";
import type { SearchBook } from "@/lib/openlibrary";

export type Result = SearchBook & { userBookId: string | null; shelf: Shelf | null };

const DOT: Record<Shelf, string> = { want: "bg-muted-foreground/50", reading: "bg-primary", finished: "bg-success" };

/** One catalog search result with the "add to shelf" split button (or its shelf badge once added). */
export function ResultRow({ r, compact = false }: { r: Result; compact?: boolean }) {
  const router = useRouter();
  const [owned, setOwned] = useState<{ id: string; shelf: Shelf } | null>(r.userBookId && r.shelf ? { id: r.userBookId, shelf: r.shelf } : null);
  const [busy, setBusy] = useState(false);

  async function add(shelf: Shelf) {
    setBusy(true);
    try {
      const { id } = await api<{ id: string }>("/api/library", "POST", {
        olKey: r.olKey,
        title: r.title,
        authors: r.authors,
        coverUrl: r.coverUrl,
        pageCount: r.pageCount,
        publishedYear: r.publishedYear,
        isbn: r.isbn,
        status: shelf,
      });
      setOwned({ id, shelf });
      track("book_added", { status: shelf, source: "search" });
      toast.success(`Added to ${SHELF_LABEL[shelf]}`, {
        description: r.title,
        action: { label: "Open", onClick: () => router.push(`/books/${id}`) },
      });
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={`flex items-center gap-4 ${compact ? "py-3" : "py-4"}`}>
      <Cover title={r.title} authors={r.authors} coverUrl={r.coverUrl} className={compact ? "w-10" : "w-12"} />
      <div className="min-w-0 flex-1">
        <p className={`font-serif leading-tight ${compact ? "text-[16px]" : "text-[18px]"}`}>{r.title}</p>
        <p className="mt-0.5 truncate text-[13px] text-muted-foreground tabular">
          {[r.authors, r.publishedYear, r.pageCount && `${r.pageCount} pages`].filter(Boolean).join(" · ")}
        </p>
      </div>
      {owned ? (
        <Link
          href={`/books/${owned.id}`}
          className={`badge shrink-0 ${owned.shelf === "finished" ? "badge-finished" : owned.shelf === "reading" ? "badge-reading" : "badge-want"}`}
        >
          <Check className="h-3 w-3" />
          {SHELF_LABEL[owned.shelf]}
        </Link>
      ) : (
        <div className="inline-flex shrink-0 rounded-md shadow-sm">
          <button type="button" className="btn btn-outline btn-sm rounded-r-none" onClick={() => add("want")} disabled={busy}>
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Want to read</span>
            <span className="sm:hidden">Add</span>
          </button>
          <Menu
            label={`Choose a shelf for ${r.title}`}
            buttonClassName="btn btn-outline btn-sm rounded-l-none border-l-0 px-2"
            button={<ChevronDown className="h-3.5 w-3.5" />}
          >
            {(close) => (
              <>
                <div className="label px-2 py-1.5">Add to shelf</div>
                {(["want", "reading", "finished"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="menuitem"
                    className="menu-item"
                    onClick={() => {
                      close();
                      add(s);
                    }}
                  >
                    <span className={`h-2 w-2 rounded-full ${DOT[s]}`} />
                    {SHELF_LABEL[s]}
                  </button>
                ))}
              </>
            )}
          </Menu>
        </div>
      )}
    </li>
  );
}
