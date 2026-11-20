import { describe, expect, it } from "vitest";
import { BADGES, getBadge, getQuest, isoWeekKey, levelFor, QUESTS, questsForWeek, xpFor, type Snapshot, type WeekStats } from "./achievements";

const empty: Snapshot = {
  sessions: 0,
  minutes: 0,
  longestSession: 0,
  finished: 0,
  finishedOnTime: 0,
  notes: 0,
  quotes: 0,
  longestStreak: 0,
  bestDayPages: 0,
  nightOwl: false,
  earlyBird: false,
  formats: [],
  challenges: 0,
  quests: 0,
};
const unlocked = (s: Snapshot) => BADGES.filter((b) => b.check(s)).map((b) => b.id);

describe("badges", () => {
  it("have unique ids", () => expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length));
  it("only welcome a brand-new reader", () => expect(unlocked(empty)).toEqual(["welcome"]));
  it("unlock from real data", () => {
    const s = { ...empty, sessions: 40, finished: 12, longestStreak: 8, longestSession: 130, formats: ["paper", "audio", "ebook"], nightOwl: true };
    expect(unlocked(s)).toEqual(
      expect.arrayContaining(["first-session", "first-book", "streak-3", "streak-7", "books-5", "books-10", "marathon", "omnivore", "night-owl"]),
    );
    expect(unlocked(s)).not.toContain("streak-30");
    expect(unlocked(s)).not.toContain("books-25");
  });
  it("report capped progress", () => {
    const b = BADGES.find((x) => x.id === "books-25")!;
    expect(b.progress!({ ...empty, finished: 12 })).toEqual({ value: 12, target: 25 });
    expect(b.progress!({ ...empty, finished: 40 })).toEqual({ value: 25, target: 25 });
    expect(BADGES.find((x) => x.id === "omnivore")!.progress!({ ...empty, formats: ["paper", "audio"] })).toEqual({ value: 2, target: 3 });
  });
  it("getBadge returns the public fields only", () => {
    expect(getBadge("marathon")).toEqual({ id: "marathon", name: "Marathon", emoji: "🏃", description: "Read for 2 hours in one session" });
    expect(getBadge("nope")).toBeUndefined();
  });
});

describe("xp and levels", () => {
  it("adds minutes, books, notes and quests", () => expect(xpFor({ minutes: 100, finished: 2, notes: 3, quests: 1 })).toBe(100 + 100 + 15 + 100));
  it("starts at level 1", () => expect(levelFor(0)).toEqual({ level: 1, title: "Fresh Ink", xpIntoLevel: 0, xpForNext: 120 }));
  it("climbs a gentle curve", () => {
    expect(levelFor(119).level).toBe(1);
    expect(levelFor(120).level).toBe(2);
    expect(levelFor(1080)).toMatchObject({ level: 4, title: "Bibliophile", xpIntoLevel: 0, xpForNext: 840 });
  });
  it("keeps the last title at high levels", () => expect(levelFor(1e6).title).toBe("Librarian of Alexandria"));
});

describe("isoWeekKey", () => {
  it("handles ordinary weeks", () => expect(isoWeekKey("2026-11-20")).toBe("2026-W47"));
  it("puts early January in the previous year's last week", () => expect(isoWeekKey("2027-01-01")).toBe("2026-W53"));
  it("puts late December in next year's week 1", () => expect(isoWeekKey("2024-12-30")).toBe("2025-W01"));
  it("is the same for every day of a week", () => expect(new Set(["2026-11-16", "2026-11-19", "2026-11-22"].map(isoWeekKey)).size).toBe(1));
});

describe("questsForWeek", () => {
  it("picks 3 distinct quests from different groups", () => {
    const q = questsForWeek("user-a", "2026-W47");
    expect(q).toHaveLength(3);
    expect(new Set(q.map((x) => x.group)).size).toBe(3);
  });
  it("is deterministic", () => expect(questsForWeek("user-a", "2026-W47")).toEqual(questsForWeek("user-a", "2026-W47")));
  it("varies across weeks and readers", () => {
    const sets = new Set(
      ["a", "b", "c", "d"].flatMap((u) => ["2026-W45", "2026-W46", "2026-W47"].map((w) => questsForWeek(u, w).map((x) => x.id).sort().join())),
    );
    expect(sets.size).toBeGreaterThan(3);
  });
  it("measures week stats", () => {
    const w: WeekStats = { minutes: 160, pages: 0, days: 2, weekendDays: 0, sessions: 2, longestSession: 50, quotes: 0, notes: 0, finished: 0, books: 1 };
    expect(getQuest("minutes-150")!.measure(w)).toBeGreaterThanOrEqual(150);
    expect(QUESTS.filter((q) => q.measure(w) >= q.target).map((q) => q.id)).toEqual(["minutes-150", "session-45"]);
  });
});
