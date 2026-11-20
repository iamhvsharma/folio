import { db, schema } from "@/db";
import type { ActivityKind } from "../db/schema";

/**
 * Records a feed event. Best-effort: a feed write must never fail the action that caused it.
 * Recorded for every reader (anonymous too) so the history is there once they go public.
 */
export async function recordActivity(userId: string, kind: ActivityKind, opts: { bookId?: string | null; data?: Record<string, unknown> } = {}) {
  try {
    await db.insert(schema.activities).values({ userId, kind, bookId: opts.bookId ?? null, data: opts.data ?? {} });
  } catch (e) {
    console.error("recordActivity failed", e);
  }
}
