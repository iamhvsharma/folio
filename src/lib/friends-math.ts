// Pure helpers for friends, the feed and the league (no DB imports, so they unit-test without the app's path aliases).
import type { ActivityKind } from "../db/schema";

export const REACTIONS = ["🔥", "👏", "❤️", "📚"] as const;
export type Reaction = (typeof REACTIONS)[number];

export const MAX_NUDGES_PER_DAY = 10;

/** Streak lengths worth a feed post: 7, 30, 50, 100, 150, 200, 365, then every 100 days. */
export function isStreakMilestone(days: number): boolean {
  return [7, 30, 50, 100, 150, 200, 365].includes(days) || (days > 365 && days % 100 === 0);
}

/** Keyset cursor over (created_at, id). `ts` is the full-precision ISO timestamp from Postgres (JS Dates drop microseconds). */
export function encodeCursor(ts: string, id: string): string {
  return `${ts}_${id}`;
}

export function decodeCursor(cursor: string | null | undefined): { ts: string; id: string } | null {
  if (!cursor) return null;
  const [ts, id] = cursor.split("_");
  if (!ts || !id || Number.isNaN(Date.parse(ts)) || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  return { ts, id };
}

/** One line describing a feed item, after the author's name. */
export function activityLine(kind: ActivityKind, data: Record<string, unknown>, label?: { name: string; emoji?: string }): string {
  switch (kind) {
    case "started":
      return "started reading";
    case "finished":
      return "finished";
    case "streak":
      return `hit a ${Number(data.days) || 0}-day reading streak`;
    case "badge":
      return `earned the ${label ? [label.emoji, label.name].filter(Boolean).join(" ") : String(data.badgeId ?? "")} badge`;
    case "quest":
      return `completed the quest “${label?.name ?? String(data.questId ?? "")}”`;
  }
}

/** Optimistically applies "my reaction is now `next`" (null = removed) to the per-emoji counts. */
export function applyReaction(counts: Record<string, number>, mine: string | null, next: string | null) {
  const out = { ...counts };
  if (mine) {
    out[mine] = (out[mine] ?? 0) - 1;
    if (out[mine] <= 0) delete out[mine];
  }
  if (next) out[next] = (out[next] ?? 0) + 1;
  return { counts: out, mine: next };
}

/** "just now", "5m", "3h", "2d", then a short date. */
export function timeAgo(at: Date, now = new Date()): string {
  const s = Math.max(0, (now.getTime() - at.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return at.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

// Invite codes: 8 chars from a 32-char lowercase alphabet without i/l/o/0 (32^8 ≈ 10^12).
const INVITE_ALPHABET = "abcdefghjkmnpqrstuvwxyz123456789";
export const INVITE_CODE = /^[a-hjkmnp-z1-9]{8}$/;

export function newInviteCode(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  return Array.from(random(8), (b) => INVITE_ALPHABET[b % 32]).join("");
}

export function isInviteCode(code: string | null | undefined): code is string {
  return !!code && INVITE_CODE.test(code);
}

export function inviteText(url: string): string {
  return `I'm tracking my reading on Folio. Join me and let's keep each other going: ${url}`;
}

/** The top `n` of a ranked league, plus my row when I'm below the cut. */
export function leagueCut<T extends { isMe: boolean }>(members: T[], n: number): { top: T[]; me: T | null } {
  const top = members.slice(0, n);
  return { top, me: top.some((m) => m.isMe) ? null : (members.find((m) => m.isMe) ?? null) };
}
