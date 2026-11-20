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

/** Consecutive reading days ending today, or yesterday if nothing is logged yet today. */
export function currentStreak(days: Set<DayKey>, today: DayKey): number {
  let day = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export function longestStreak(days: Iterable<DayKey>): { length: number; start?: DayKey; end?: DayKey } {
  const sorted = [...new Set(days)].sort();
  let best = { length: 0 } as { length: number; start?: DayKey; end?: DayKey };
  let runStart = sorted[0];
  let runLen = 0;
  sorted.forEach((d, i) => {
    if (i > 0 && addDays(sorted[i - 1], 1) === d) runLen++;
    else {
      runStart = d;
      runLen = 1;
    }
    if (runLen > best.length) best = { length: runLen, start: runStart, end: d };
  });
  return best;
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
