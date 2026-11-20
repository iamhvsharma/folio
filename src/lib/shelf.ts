import type { Shelf } from "@/db/schema";

type Current = { startedAt: Date | null; finishedAt: Date | null; currentPage: number };

/** Field updates implied by moving a book to `next`. */
export function shelfTransition(next: Shelf, cur: Current, pageCount: number | null, now = new Date()) {
  if (next === "reading") return { status: next, startedAt: cur.startedAt ?? now, finishedAt: null };
  if (next === "finished")
    return {
      status: next,
      startedAt: cur.startedAt ?? now,
      finishedAt: cur.finishedAt ?? now,
      currentPage: pageCount ?? cur.currentPage,
    };
  return { status: next, finishedAt: null };
}

export const SHELF_LABEL: Record<Shelf, string> = {
  reading: "Reading now",
  want: "Want to read",
  finished: "Finished",
};
