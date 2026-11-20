// Pure helpers for challenges and insights (no DB imports, so they unit-test without the app's path aliases).
import type { ChallengeKind } from "../db/schema";

export const KIND_LABEL: Record<ChallengeKind, { label: string; unit: string }> = {
  minutes: { label: "Minutes read", unit: "min" },
  pages: { label: "Pages read", unit: "pages" },
  books: { label: "Books finished", unit: "books" },
  book: { label: "Read the same book", unit: "%" },
};

/** Percent toward the goal, clamped to 0–100. For kind "book" the value already is a percent. */
export function progressPercent(kind: ChallengeKind, value: number, target: number | null): number {
  const pct = kind === "book" ? value : target && target > 0 ? (value / target) * 100 : 0;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

/** Ranks members by value (desc), ties share a rank, then by name. */
export function rankMembers<T extends { value: number; name: string }>(members: T[]): (T & { rank: number })[] {
  const sorted = [...members].sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  let rank = 0;
  let prev: number | null = null;
  return sorted.map((m, i) => {
    if (m.value !== prev) rank = i + 1;
    prev = m.value;
    return { ...m, rank };
  });
}

export type Bucket = "morning" | "afternoon" | "evening" | "night";
export const BUCKET_LABEL: Record<Bucket, string> = { morning: "Morning", afternoon: "Afternoon", evening: "Evening", night: "Night" };

export function bucketForHour(h: number): Bucket {
  if (h >= 5 && h < 12) return "morning";
  if (h >= 12 && h < 17) return "afternoon";
  if (h >= 17 && h < 22) return "evening";
  return "night";
}

