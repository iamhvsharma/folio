// Pure date/stat helpers. Days are "YYYY-MM-DD" keys in the reader's timezone.

export type DayKey = string;

export function dayKey(date: Date, timeZone: string): DayKey {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function addDays(key: DayKey, n: number): DayKey {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = Monday … 6 = Sunday */
export function weekdayIndex(key: DayKey): number {
  return (new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** True for days that keep a streak alive without reading (rest days, spent freezes). */
export type Bridge = (day: DayKey) => boolean;
const noBridge: Bridge = () => false;

/** Is `day` one of the rest days in a Mon=1 … Sun=64 bitmask? */
export const isRestDay = (mask: number, day: DayKey) => (mask & (1 << weekdayIndex(day))) !== 0;

/**
 * Consecutive reading days ending today (an empty today is still "in progress", so it doesn't break).
 * Bridged days (rest days / freezes) neither count nor break the streak.
 */
export function currentStreak(days: Set<DayKey>, today: DayKey, bridge: Bridge = noBridge): number {
  let n = days.has(today) ? 1 : 0;
  let day = addDays(today, -1);
  for (let guard = 0; guard < 3660; guard++) {
    if (days.has(day)) n++;
    else if (!bridge(day)) break;
    day = addDays(day, -1);
  }
  return n;
}

export function longestStreak(days: Iterable<DayKey>, bridge: Bridge = noBridge): { length: number; start?: DayKey; end?: DayKey } {
  const sorted = [...new Set(days)].sort();
  let best = { length: 0 } as { length: number; start?: DayKey; end?: DayKey };
  let run = 0;
  let runStart: DayKey | undefined;
  for (let i = 0; i < sorted.length; i++) {
    const d = sorted[i];
    const prev = sorted[i - 1];
    // The run continues if every day between the previous reading day and this one is bridged.
    let joined = prev !== undefined;
    for (let g = prev ? addDays(prev, 1) : d; joined && g < d; g = addDays(g, 1)) if (!bridge(g)) joined = false;
    if (joined) run++;
    else {
      run = 1;
      runStart = d;
    }
    if (run > best.length) best = { length: run, start: runStart, end: d };
  }
  return best;
}

/**
 * Missed days (not read, not bridged) between the last reading day and yesterday: the gap a
 * streak freeze would have to cover. Empty if yesterday was fine or there's no recent streak.
 */
export function missedDaysBeforeToday(days: Set<DayKey>, today: DayKey, bridge: Bridge = noBridge): DayKey[] {
  const missed: DayKey[] = [];
  let day = addDays(today, -1);
  for (let guard = 0; guard < 60; guard++) {
    if (days.has(day)) return missed.reverse();
    if (!bridge(day)) missed.push(day);
    day = addDays(day, -1);
  }
  return [];
}

/** Day the book is finished at the current pace, or null without a pace. */
export function predictFinish(pagesLeft: number, pagesPerDay: number, today: DayKey): DayKey | null {
  if (pagesLeft <= 0) return today;
  if (!(pagesPerDay > 0)) return null;
  return addDays(today, Math.ceil(pagesLeft / pagesPerDay));
}

/** Heatmap bucket: 0 · 1–15 · 16–30 · 31–60 · 60+ minutes */
export function heatLevel(minutes: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0;
  if (minutes <= 15) return 1;
  if (minutes <= 30) return 2;
  if (minutes <= 60) return 3;
  return 4;
}

/** Monday-first keys of the week containing `today`. */
export function weekOf(today: DayKey): DayKey[] {
  const monday = addDays(today, -weekdayIndex(today));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function formatDay(key: DayKey, opts: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) {
  return new Date(`${key}T12:00:00Z`).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Stable hue from a title, for the generated cover face. */
export function titleHue(title: string): number {
  let h = 0;
  for (const ch of title) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

/** Average pages/day over the last `window` days, or since the first session if that's more recent. */
export function pagesPerDay(daily: { day: string; pages: number }[], today: DayKey, window = 14) {
  if (!daily.length) return 0;
  const windowStart = addDays(today, -(window - 1));
  const from = daily[0].day > windowStart ? daily[0].day : windowStart;
  const span = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5) + 1;
  const pages = daily.filter((d) => d.day >= from).reduce((s, d) => s + d.pages, 0);
  return pages / Math.max(span, 1);
}
