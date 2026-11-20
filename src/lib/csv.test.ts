import { describe, expect, it } from "vitest";
import { parseCsv, toCsv, toRecords } from "./csv";

describe("parseCsv", () => {
  it("parses quoted fields, escaped quotes, commas and newlines", () => {
    const text = 'Title,Author\r\n"Hello, World","He said ""hi"""\r\n"Multi\nline",X\r\n';
    expect(parseCsv(text)).toEqual([
      ["Title", "Author"],
      ["Hello, World", 'He said "hi"'],
      ["Multi\nline", "X"],
    ]);
  });
  it("strips a BOM and handles LF, CR and missing trailing newline", () => {
    expect(parseCsv("﻿a,b\nc,d\re,f")).toEqual([
      ["a", "b"],
      ["c", "d"],
      ["e", "f"],
    ]);
  });
  it("keeps empty fields and drops blank lines", () => {
    expect(parseCsv("a,,c\n\n,,\n")).toEqual([
      ["a", "", "c"],
      ["", "", ""],
    ]);
  });
  it("reads Goodreads' =\"…\" ISBN cells as text", () => {
    expect(parseCsv('ISBN\n"=""0141439513"""')).toEqual([["ISBN"], ['="0141439513"']]);
  });
});

it("toRecords maps headers to values", () => {
  expect(toRecords([["A", " B "], ["1"]])).toEqual([{ A: "1", B: "" }]);
});

it("toCsv round-trips through parseCsv", () => {
  const rows = [["Title", "Note"], ['Say "hi", ok', "two\nlines"], ["plain", ""]];
  expect(parseCsv(toCsv(rows))).toEqual(rows);
});
