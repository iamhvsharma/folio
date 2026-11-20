import { describe, expect, it } from "vitest";
import type { Wrapped } from "./insights";
import { buildSlides, isEmpty, timeLabel } from "./wrapped-slides";

const base: Wrapped = {
  year: 2026,
  books: 0,
  covers: [],
  pages: 0,
  hours: 0,
  minutes: 0,
  readingDays: 0,
  longestStreak: 0,
  topMonth: null,
  topAuthor: null,
  topBook: null,
  quote: null,
};

const full: Wrapped = {
  ...base,
  books: 14,
  pages: 4210,
  hours: 81,
  minutes: 4870,
  readingDays: 190,
  longestStreak: 23,
  topMonth: { name: "July", minutes: 900 },
  topAuthor: { name: "Ursula K. Le Guin", books: 3 },
  topBook: { title: "The Dispossessed", authors: "Ursula K. Le Guin", coverUrl: null, rating: 5 },
  quote: { body: "You cannot buy the revolution.", title: "The Dispossessed", authors: "Ursula K. Le Guin, Other", page: 301 },
};

describe("buildSlides", () => {
  it("includes every slide when there's data, intro first and summary last", () => {
    const ids = buildSlides(full).map((s) => s.id);
    expect(ids).toEqual(["intro", "books", "pages", "streak", "month", "author", "top", "quote", "summary"]);
  });

  it("skips slides without data", () => {
    const ids = buildSlides({ ...base, minutes: 45, readingDays: 2, topMonth: { name: "March", minutes: 45 } }).map((s) => s.id);
    expect(ids).toEqual(["intro", "pages", "month", "summary"]);
  });

  it("falls back to time read when no pages were logged (audiobooks)", () => {
    const pages = buildSlides({ ...base, minutes: 300, readingDays: 4 }).find((s) => s.id === "pages");
    expect(pages).toMatchObject({ kicker: "You read for", big: "5 hours" });
  });

  it("singularises and credits the first author on the quote", () => {
    const s = buildSlides({ ...full, books: 1, topAuthor: { name: "X", books: 1 } });
    expect(s.find((x) => x.id === "books")).toMatchObject({ unit: "book" });
    expect(s.some((x) => x.id === "author")).toBe(false);
    expect(s.find((x) => x.id === "quote")).toMatchObject({ caption: "The Dispossessed — Ursula K. Le Guin, p. 301" });
  });
});

describe("helpers", () => {
  it("timeLabel switches to hours at 2h", () => {
    expect(timeLabel(1)).toBe("1 minute");
    expect(timeLabel(119)).toBe("119 minutes");
    expect(timeLabel(150)).toBe("3 hours");
  });
  it("isEmpty", () => {
    expect(isEmpty(base)).toBe(true);
    expect(isEmpty(full)).toBe(false);
  });
});
