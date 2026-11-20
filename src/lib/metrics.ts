// Pure helpers for the /admin dashboard. Days are UTC "YYYY-MM-DD" keys; a reader is "active" on a day they logged a session.
import { addDays, weekdayIndex, type DayKey } from "./stats";

export type ReadDay = { userId: string; day: DayKey; minutes: number };
export type Rate = { n: number; of: number };

export const RETENTION_DAYS = [1, 7, 30] as const;

export const daysBetween = (a: DayKey, b: DayKey) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
export const mondayOf = (day: DayKey) => addDays(day, -weekdayIndex(day));
export const pct = (r: Rate) => (r.of ? Math.round((r.n / r.of) * 100) : null);

/** Distinct readers with a session in the last 1 / 7 / 30 days, today included. */
export function activeCounts(rows: ReadDay[], today: DayKey) {
  const within = (n: number) => new Set(rows.filter((r) => r.day <= today && daysBetween(r.day, today) < n).map((r) => r.userId)).size;
  return { dau: within(1), wau: within(7), mau: within(30) };
}

/**
 * Cohort = readers grouped by the UTC week (Monday) of their FIRST session.
 * DN retention = share of the cohort who read again on day N or later after that first session.
 * Only readers whose first session is at least N days old count towards DN (`of`), so young cohorts aren't penalised.
 */
export function retentionCohorts(rows: ReadDay[], today: DayKey, weeks = 8) {
  const byUser = new Map<string, { first: DayKey; last: DayKey }>();
  for (const r of rows) {
    const u = byUser.get(r.userId);
    if (!u) byUser.set(r.userId, { first: r.day, last: r.day });
    else {
      if (r.day < u.first) u.first = r.day;
      if (r.day > u.last) u.last = r.day;
    }
  }
  const start = addDays(mondayOf(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, i) => {
    const week = addDays(start, 7 * i);
    const members = [...byUser.values()].filter((u) => mondayOf(u.first) === week);
    const rates = RETENTION_DAYS.map((n) => {
      const eligible = members.filter((u) => daysBetween(u.first, today) >= n);
      return { n: eligible.filter((u) => daysBetween(u.first, u.last) >= n).length, of: eligible.length };
    });
    return { week, size: members.length, d1: rates[0], d7: rates[1], d30: rates[2] };
  }).reverse();
}

/** Per UTC week: readers active, and per active reader the average distinct reading days and minutes. Newest first; the current week is partial. */
export function weeklyTrend(rows: ReadDay[], today: DayKey, weeks = 12) {
  const start = addDays(mondayOf(today), -7 * (weeks - 1));
  const buckets = new Map<DayKey, Map<string, { days: number; minutes: number }>>();
  for (const r of rows) {
    if (r.day < start || r.day > today) continue;
    const w = mondayOf(r.day);
    const users = buckets.get(w) ?? new Map();
    const u = users.get(r.userId) ?? { days: 0, minutes: 0 };
    u.days += 1;
    u.minutes += r.minutes;
    users.set(r.userId, u);
    buckets.set(w, users);
  }
  return Array.from({ length: weeks }, (_, i) => {
    const week = addDays(start, 7 * i);
    const users = [...(buckets.get(week)?.values() ?? [])];
    const active = users.length;
    const avg = (k: "days" | "minutes") => (active ? users.reduce((s, u) => s + u[k], 0) / active : 0);
    return { week, active, days: Math.round(avg("days") * 10) / 10, minutes: Math.round(avg("minutes")), partial: addDays(week, 6) > today };
  }).reverse();
}
