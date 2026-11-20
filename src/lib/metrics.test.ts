import { describe, expect, it } from "vitest";
import { activeCounts, daysBetween, mondayOf, pct, retentionCohorts, weeklyTrend, type ReadDay } from "./metrics";

const today = "2026-11-20"; // a Friday
const r = (userId: string, day: string, minutes = 20): ReadDay => ({ userId, day, minutes });

it("daysBetween / mondayOf", () => {
  expect(daysBetween("2026-10-31", "2026-11-02")).toBe(2);
  expect(mondayOf(today)).toBe("2026-11-16");
  expect(mondayOf("2026-11-16")).toBe("2026-11-16");
});

it("pct is null without a denominator", () => {
  expect(pct({ n: 1, of: 3 })).toBe(33);
  expect(pct({ n: 0, of: 0 })).toBeNull();
});

it("activeCounts uses rolling 1/7/30-day windows", () => {
  const rows = [r("a", today), r("a", "2026-11-19"), r("b", "2026-11-14"), r("c", "2026-10-22"), r("d", "2026-10-21")];
  expect(activeCounts(rows, today)).toEqual({ dau: 1, wau: 2, mau: 3 });
});

describe("retentionCohorts", () => {
  it("groups by first-session week and counts reading on day N or later", () => {
    const rows = [
      // cohort 2026-10-12: a reads day 0, 1 and 31; b only day 0; c day 0 and 8
      r("a", "2026-10-12"), r("a", "2026-10-13"), r("a", "2026-11-12"),
      r("b", "2026-10-14"),
      r("c", "2026-10-18"), r("c", "2026-10-26"),
    ];
    const week = retentionCohorts(rows, today).find((c) => c.week === "2026-10-12")!;
    expect(week.size).toBe(3);
    expect(week.d1).toEqual({ n: 2, of: 3 });
    expect(week.d7).toEqual({ n: 2, of: 3 }); // a (day 31) and c (day 8): "or later"
    expect(week.d30).toEqual({ n: 1, of: 3 });
    expect(retentionCohorts([r("x", "2026-11-02"), r("x", "2026-11-19")], today).find((c) => c.week === "2026-11-02")!.d30).toEqual({ n: 0, of: 0 }); // 18 days old: not yet eligible
  });

  it("leaves readers too new for DN out of the denominator", () => {
    const week = retentionCohorts([r("a", "2026-11-19")], today)[0];
    expect(week.week).toBe("2026-11-16");
    expect(week.d1).toEqual({ n: 0, of: 1 });
    expect(week.d7).toEqual({ n: 0, of: 0 });
  });

  it("returns newest week first, including empty weeks", () => {
    const cohorts = retentionCohorts([], today, 4);
    expect(cohorts.map((c) => c.week)).toEqual(["2026-11-16", "2026-11-09", "2026-11-02", "2026-10-26"]);
    expect(cohorts.every((c) => c.size === 0)).toBe(true);
  });
});

describe("weeklyTrend", () => {
  it("averages reading days and minutes per active reader", () => {
    const rows = [r("a", "2026-11-09", 30), r("a", "2026-11-10", 30), r("a", "2026-11-11", 30), r("b", "2026-11-12", 10)];
    const [current, last] = weeklyTrend(rows, today, 2);
    expect(current).toMatchObject({ week: "2026-11-16", active: 0, days: 0, minutes: 0, partial: true });
    expect(last).toMatchObject({ week: "2026-11-09", active: 2, days: 2, minutes: 50, partial: false });
  });

  it("ignores days outside the window", () => {
    expect(weeklyTrend([r("a", "2025-01-01")], today, 2).every((w) => w.active === 0)).toBe(true);
  });
});
