import { describe, expect, it } from "vitest";
import { parseClippings, splitTitleLine } from "./kindle";

const SAMPLE = [
  "﻿Middlemarch (Eliot, George)",
  "- Your Highlight on page 707 | Location 10835-10836 | Added on Saturday, 4 March 2023 10:12:45",
  "",
  "What do we live for, if it is not to make life less difficult to each other?",
  "==========",
  "Middlemarch (Eliot, George)",
  "- Your Note on page 707 | Location 10836 | Added on Saturday, 4 March 2023 10:13:01",
  "",
  "Dorothea's whole philosophy in one line.",
  "==========",
  "Middlemarch (Eliot, George)",
  "- Your Bookmark on page 12 | Location 170 | Added on Saturday, 4 March 2023 10:14:00",
  "",
  "",
  "==========",
  "Middlemarch (Eliot, George)",
  "- Your Highlight on page 69 | Location 1050-1051 | Added on Sunday, 5 March 2023 09:00:00",
  "",
  "It is a narrow mind which cannot look at a subject from various points of view.",
  "==========",
  "Middlemarch (Eliot, George)",
  "- Your Highlight on page 707 | Location 10835-10836 | Added on Monday, 6 March 2023 08:00:00",
  "",
  "What do we live for, if it is not to make life less difficult to each other?",
  "==========",
  "Thinking, Fast and Slow (Daniel Kahneman)",
  "- Your Highlight on Location 4321-4322 | Added on Tuesday, 7 March 2023 21:00:00",
  "",
  "Nothing in life is as important as you think it is, while you are thinking about it.",
  "==========",
  "",
].join("\r\n");

describe("parseClippings", () => {
  const books = parseClippings(SAMPLE);

  it("groups clips by book and skips bookmarks and duplicates", () => {
    expect(books.map((b) => [b.title, b.clips.length])).toEqual([
      ["Middlemarch", 3],
      ["Thinking, Fast and Slow", 1],
    ]);
  });

  it("flips 'Last, First' authors and strips the BOM", () => {
    expect(books[0].authors).toBe("George Eliot");
    expect(books[0].title).toBe("Middlemarch");
  });

  it("reads kind, page and location, sorted by location", () => {
    expect(books[0].clips.map((c) => [c.kind, c.page, c.location])).toEqual([
      ["quote", 69, 1050],
      ["quote", 707, 10835],
      ["note", 707, 10836],
    ]);
    expect(books[1].clips[0]).toMatchObject({ kind: "quote", page: null, location: 4321 });
  });

  it("returns nothing for unrelated text", () => {
    expect(parseClippings("hello\nworld")).toEqual([]);
  });
});

describe("splitTitleLine", () => {
  it("uses the last parenthesised group as the author", () => {
    expect(splitTitleLine("Dune (Dune Chronicles, Book 1) (Frank Herbert)")).toEqual({
      title: "Dune (Dune Chronicles, Book 1)",
      authors: "Frank Herbert",
    });
  });
  it("joins multiple authors", () => {
    expect(splitTitleLine("Freakonomics (Levitt, Steven D.;Dubner, Stephen J.)").authors).toBe("Steven D. Levitt, Stephen J. Dubner");
  });
  it("falls back when there is no author", () => {
    expect(splitTitleLine("Untitled notes")).toEqual({ title: "Untitled notes", authors: "Unknown author" });
  });
});
