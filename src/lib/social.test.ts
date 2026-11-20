import { describe, expect, it } from "vitest";
import { bucketForHour, progressPercent, rankMembers } from "./social-math";

describe("progressPercent", () => {
  it("scales value against target", () => expect(progressPercent("minutes", 150, 600)).toBe(25));
  it("clamps above 100", () => expect(progressPercent("pages", 900, 500)).toBe(100));
  it("is 0 without a target", () => expect(progressPercent("books", 3, null)).toBe(0));
  it("uses the value as a percent for same-book challenges", () => expect(progressPercent("book", 42, null)).toBe(42));
  it("never goes negative", () => expect(progressPercent("book", -5, null)).toBe(0));
});

describe("rankMembers", () => {
  it("sorts by value and shares ranks on ties", () => {
    const r = rankMembers([
      { name: "Cy", value: 10 },
      { name: "Ana", value: 30 },
      { name: "Bo", value: 10 },
    ]);
    expect(r.map((m) => [m.name, m.rank])).toEqual([
      ["Ana", 1],
      ["Bo", 2],
      ["Cy", 2],
    ]);
  });
});

describe("bucketForHour", () => {
  it("buckets the day", () => {
    expect([6, 13, 19, 23, 3].map(bucketForHour)).toEqual(["morning", "afternoon", "evening", "night", "night"]);
  });
});
