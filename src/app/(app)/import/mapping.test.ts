import { describe, expect, it } from "vitest";
import { parseCsv, toRecords } from "../../../lib/csv";
import { cleanDate, cleanIsbn, detectSource, mapRecord } from "./mapping";

describe("mapping", () => {
  it("maps a Goodreads row", () => {
    const [r] = toRecords(
      parseCsv(
        'Book Id,Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Year Published,Original Publication Year,Date Read,Exclusive Shelf\n' +
          '1,Middlemarch,George Eliot,"=""0141439548""","=""9780141439549""",5,880,2003,1871,2026/03/04,read\n',
      ),
    );
    expect(detectSource(Object.keys(r))).toBe("goodreads");
    expect(mapRecord(r, "goodreads")).toEqual({
      title: "Middlemarch",
      authors: "George Eliot",
      isbn: "9780141439549",
      pageCount: 880,
      publishedYear: 1871,
      status: "finished",
      rating: 5,
      finishedAt: "2026-03-04",
      startedAt: null,
    });
  });

  it("maps a StoryGraph row (decimal rating, format, status)", () => {
    const r = { Title: "Piranesi", Authors: "Susanna Clarke", "ISBN/UID": "9781635575637", Format: "audio", "Read Status": "currently-reading", "Star Rating": "4.5" };
    expect(detectSource(Object.keys(r))).toBe("storygraph");
    expect(mapRecord(r, "storygraph")).toMatchObject({ status: "reading", rating: 5, format: "audio", isbn: "9781635575637" });
  });

  it("flags rows without a title and defaults unknown shelves to want", () => {
    expect(mapRecord({ Title: "" }, "generic")).toEqual({ error: "No title" });
    expect(mapRecord({ Title: "X", "Exclusive Shelf": "favorites" }, "goodreads")).toMatchObject({ status: "want", rating: null });
  });

  it("cleans ISBNs and dates", () => {
    expect(cleanIsbn('="0-14-143954-8"')).toBe("0141439548");
    expect(cleanIsbn('=""')).toBeNull();
    expect(cleanDate("2023/5/4 10:00")).toBe("2023-05-04");
    expect(cleanDate("May 4")).toBeNull();
  });

  it("detects Folio exports", () => {
    expect(detectSource(["Title", "Author", "Shelf", "Current progress"])).toBe("folio");
    expect(detectSource(["Name"])).toBeNull();
  });
});
