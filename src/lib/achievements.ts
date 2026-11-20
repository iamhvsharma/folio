// Pure progression rules: badges, XP/levels and weekly quests (no DB imports, so they unit-test without path aliases).

/** Lifetime totals a reader's badges and XP are computed from. Local days/hours use the reader's timezone. */
export type Snapshot = {
  sessions: number;
  minutes: number;
  longestSession: number; // minutes
  finished: number;
  finishedOnTime: number; // finished on or before their target date
  notes: number; // notes + quotes
  quotes: number;
  longestStreak: number;
  bestDayPages: number;
  nightOwl: boolean; // a session started 22:00–04:00
  earlyBird: boolean; // a session started 05:00–08:00
  formats: string[]; // distinct session formats
  challenges: number; // joined or created
  quests: number; // completed weekly quests, all time
};

/** One reader's totals for a single Monday–Sunday week. */
export type WeekStats = {
  minutes: number;
  pages: number;
  days: number;
  weekendDays: number;
  sessions: number;
  longestSession: number;
  quotes: number;
  notes: number;
  finished: number;
  books: number; // distinct books read
};

export type Progress = { value: number; target: number };

export type Badge = {
  id: string;
  name: string;
  emoji: string;
  description: string;
  check: (s: Snapshot) => boolean;
  progress?: (s: Snapshot) => Progress;
};

const atLeast = (pick: (s: Snapshot) => number, target: number) => ({
  check: (s: Snapshot) => pick(s) >= target,
  progress: (s: Snapshot) => ({ value: Math.min(pick(s), target), target }),
});

export const BADGES: Badge[] = [
  { id: "welcome", name: "Hello, reader", emoji: "👋", description: "Opened your Folio", check: () => true },
  { id: "first-session", name: "First page", emoji: "📖", description: "Logged your first reading session", ...atLeast((s) => s.sessions, 1) },
  { id: "first-book", name: "The end", emoji: "🏁", description: "Finished your first book", ...atLeast((s) => s.finished, 1) },
  { id: "streak-3", name: "Warming up", emoji: "🔥", description: "Read 3 days in a row", ...atLeast((s) => s.longestStreak, 3) },
  { id: "streak-7", name: "Week strong", emoji: "📅", description: "Read 7 days in a row", ...atLeast((s) => s.longestStreak, 7) },
  { id: "streak-30", name: "Habit formed", emoji: "🌱", description: "Read 30 days in a row", ...atLeast((s) => s.longestStreak, 30) },
  { id: "streak-100", name: "Centurion", emoji: "💯", description: "Read 100 days in a row", ...atLeast((s) => s.longestStreak, 100) },
  { id: "streak-365", name: "Year of reading", emoji: "🌍", description: "Read 365 days in a row", ...atLeast((s) => s.longestStreak, 365) },
  { id: "books-5", name: "Shelf starter", emoji: "📚", description: "Finished 5 books", ...atLeast((s) => s.finished, 5) },
  { id: "books-10", name: "Double digits", emoji: "🔟", description: "Finished 10 books", ...atLeast((s) => s.finished, 10) },
  { id: "books-25", name: "Well read", emoji: "🎓", description: "Finished 25 books", ...atLeast((s) => s.finished, 25) },
  { id: "books-50", name: "Half a hundred", emoji: "🏛️", description: "Finished 50 books", ...atLeast((s) => s.finished, 50) },
  { id: "books-100", name: "The hundred", emoji: "👑", description: "Finished 100 books", ...atLeast((s) => s.finished, 100) },
  { id: "marathon", name: "Marathon", emoji: "🏃", description: "Read for 2 hours in one session", ...atLeast((s) => s.longestSession, 120) },
  { id: "century-day", name: "Century day", emoji: "⚡", description: "Read 100 pages in one day", ...atLeast((s) => s.bestDayPages, 100) },
  { id: "night-owl", name: "Night owl", emoji: "🦉", description: "Started a session between 10 pm and 4 am", check: (s) => s.nightOwl },
  { id: "early-bird", name: "Early bird", emoji: "🐦", description: "Started a session between 5 and 8 am", check: (s) => s.earlyBird },
  { id: "quotes-10", name: "Quote collector", emoji: "✍️", description: "Saved 10 quotes", ...atLeast((s) => s.quotes, 10) },
  { id: "quotes-50", name: "Commonplace book", emoji: "📜", description: "Saved 50 quotes", ...atLeast((s) => s.quotes, 50) },
  { id: "omnivore", name: "Omnivore", emoji: "🎧", description: "Read on paper, as an e-book and as audio", ...atLeast((s) => ["paper", "ebook", "audio"].filter((f) => s.formats.includes(f)).length, 3) },
  { id: "on-time", name: "Ahead of schedule", emoji: "⏰", description: "Finished a book by its target date", ...atLeast((s) => s.finishedOnTime, 1) },
  { id: "team-player", name: "Team player", emoji: "🤝", description: "Joined or started a challenge", ...atLeast((s) => s.challenges, 1) },
];

const badgeById = new Map(BADGES.map((b) => [b.id, b]));

export function getBadge(id: string): { id: string; name: string; emoji: string; description: string } | undefined {
  const b = badgeById.get(id);
  return b && { id: b.id, name: b.name, emoji: b.emoji, description: b.description };
}

// ─── XP and levels ───────────────────────────────────────────────────────────

export const XP = { book: 50, note: 5, quest: 100 };

export function xpFor(s: Pick<Snapshot, "minutes" | "finished" | "notes" | "quests">): number {
  return s.minutes + XP.book * s.finished + XP.note * s.notes + XP.quest * s.quests;
}

const TITLES = [
  "Fresh Ink",
  "Page-turner",
  "Bookworm",
  "Bibliophile",
  "Chapter Chaser",
  "Story Keeper",
  "Literati",
  "Lorekeeper",
  "Scholar",
  "Sage",
  "Archivist",
  "Librarian of Alexandria",
];

/** Total XP needed to reach `level` (level 1 starts at 0): 120·(level−1)². */
export const xpToReach = (level: number) => 120 * (level - 1) ** 2;

export function levelFor(xp: number) {
  let level = 1;
  while (xpToReach(level + 1) <= xp) level++;
  return {
    level,
    title: TITLES[Math.min(level, TITLES.length) - 1],
    xpIntoLevel: xp - xpToReach(level),
    xpForNext: xpToReach(level + 1) - xpToReach(level),
  };
}

export type Level = ReturnType<typeof levelFor>;

// ─── Weekly quests ───────────────────────────────────────────────────────────

export type Quest = { id: string; name: string; emoji: string; target: number; group: string; measure: (w: WeekStats) => number };

export const QUESTS: Quest[] = [
  { id: "days-5", name: "Read on 5 days", emoji: "📅", target: 5, group: "days", measure: (w) => w.days },
  { id: "days-3", name: "Read on 3 days", emoji: "🗓️", target: 3, group: "days", measure: (w) => w.days },
  { id: "weekend", name: "Read on Saturday and Sunday", emoji: "☕", target: 2, group: "weekend", measure: (w) => w.weekendDays },
  { id: "minutes-150", name: "Read for 150 minutes", emoji: "⏱️", target: 150, group: "minutes", measure: (w) => w.minutes },
  { id: "minutes-240", name: "Read for 4 hours", emoji: "⌛", target: 240, group: "minutes", measure: (w) => w.minutes },
  { id: "pages-150", name: "Read 150 pages", emoji: "📄", target: 150, group: "pages", measure: (w) => w.pages },
  { id: "pages-300", name: "Read 300 pages", emoji: "📑", target: 300, group: "pages", measure: (w) => w.pages },
  { id: "session-45", name: "One 45-minute session", emoji: "🧘", target: 45, group: "session", measure: (w) => w.longestSession },
  { id: "sessions-5", name: "Log 5 sessions", emoji: "✅", target: 5, group: "sessions", measure: (w) => w.sessions },
  { id: "quotes-3", name: "Save 3 quotes", emoji: "✍️", target: 3, group: "notes", measure: (w) => w.quotes },
  { id: "notes-2", name: "Write 2 notes or quotes", emoji: "🗒️", target: 2, group: "notes", measure: (w) => w.notes },
  { id: "books-2", name: "Read from 2 different books", emoji: "🔀", target: 2, group: "books", measure: (w) => w.books },
  { id: "finish-1", name: "Finish a book", emoji: "🏁", target: 1, group: "finish", measure: (w) => w.finished },
];

const questById = new Map(QUESTS.map((q) => [q.id, q]));
export const getQuest = (id: string) => questById.get(id);

/** ISO week of a "YYYY-MM-DD" day, e.g. "2026-W47". */
export function isoWeekKey(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7)); // Thursday of the same week decides the year
  const year = d.getUTCFullYear();
  const week = Math.floor((d.getTime() - Date.UTC(year, 0, 1)) / (7 * 864e5)) + 1;
  return `${year}-W${String(week).padStart(2, "0")}`;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Three quests for a reader's week: stable for the same inputs, never two from the same group. */
export function questsForWeek(userId: string, weekKey: string): Quest[] {
  const picked: Quest[] = [];
  const order = [...QUESTS].sort((a, b) => hash(`${userId}|${weekKey}|${a.id}`) - hash(`${userId}|${weekKey}|${b.id}`));
  for (const q of order) {
    if (picked.length === 3) break;
    if (!picked.some((p) => p.group === q.group)) picked.push(q);
  }
  return picked;
}
