import { describe, expect, it } from "vitest";
import { addDays, currentStreak, dayKey, heatLevel, longestStreak, pagesPerDay, predictFinish, weekOf } from "./stats";

describe("currentStreak", () => {
  const today = "2026-11-20";
  it("counts back from today", () => {
    expect(currentStreak(new Set(["2026-11-18", "2026-11-19", "2026-11-20"]), today)).toBe(3);
  });
  it("keeps yesterday's streak alive when today is empty", () => {
    expect(currentStreak(new Set(["2026-11-18", "2026-11-19"]), today)).toBe(2);
  });
  it("breaks on a gap", () => {
    expect(currentStreak(new Set(["2026-11-17", "2026-11-18"]), today)).toBe(0);
  });
  it("crosses month boundaries", () => {
    expect(currentStreak(new Set(["2026-10-31", "2026-11-01"]), "2026-11-01")).toBe(2);
  });
});

describe("longestStreak", () => {
  it("finds the longest run", () => {
    expect(longestStreak(["2026-01-01", "2026-01-02", "2026-01-05", "2026-01-06", "2026-01-07"])).toEqual({
      length: 3,
      start: "2026-01-05",
      end: "2026-01-07",
    });
  });
  it("handles empty input", () => expect(longestStreak([]).length).toBe(0));
});

describe("predictFinish", () => {
  it("rounds up partial days", () => expect(predictFinish(168, 24, "2026-11-20")).toBe("2026-11-27"));
  it("returns null without a pace", () => expect(predictFinish(100, 0, "2026-11-20")).toBeNull());
  it("returns today when done", () => expect(predictFinish(0, 0, "2026-11-20")).toBe("2026-11-20"));
});

it("dayKey respects the timezone", () => {
  const d = new Date("2026-11-20T02:00:00Z");
  expect(dayKey(d, "UTC")).toBe("2026-11-20");
  expect(dayKey(d, "America/Los_Angeles")).toBe("2026-11-19");
});

it("weekOf starts on Monday", () => {
  const w = weekOf("2026-11-20"); // a Friday
  expect(w[0]).toBe("2026-11-16");
  expect(w[6]).toBe(addDays("2026-11-16", 6));
});

it("heatLevel buckets", () => {
  expect([0, 10, 20, 45, 90].map(heatLevel)).toEqual([0, 1, 2, 3, 4]);
});

describe("pagesPerDay", () => {
  it("uses days since the first session when newer than the window", () => {
    expect(pagesPerDay([{ day: "2026-11-20", pages: 42 }], "2026-11-20")).toBe(42);
    expect(pagesPerDay([{ day: "2026-11-19", pages: 30 }, { day: "2026-11-20", pages: 10 }], "2026-11-20")).toBe(20);
  });
  it("caps at a 14-day window", () => {
    expect(pagesPerDay([{ day: "2026-01-01", pages: 999 }, { day: "2026-11-20", pages: 28 }], "2026-11-20")).toBe(2);
  });
  it("is 0 without sessions", () => expect(pagesPerDay([], "2026-11-20")).toBe(0));
});
