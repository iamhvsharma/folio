import type { BookFormat, Shelf } from "@/db/schema";

export type Source = "goodreads" | "storygraph" | "folio" | "generic";

export type ImportRow = {
  title: string;
  authors: string;
  isbn: string | null;
  pageCount: number | null;
  publishedYear: number | null;
  status: Shelf;
  rating: number | null;
  format?: BookFormat;
  finishedAt: string | null;
  startedAt: string | null;
};

export const SOURCE_LABEL: Record<Source, string> = {
  goodreads: "Goodreads",
  storygraph: "StoryGraph",
  folio: "Folio",
  generic: "CSV",
};

export function detectSource(headers: string[]): Source | null {
  const h = new Set(headers.map((x) => x.trim()));
  if (h.has("Exclusive Shelf")) return "goodreads";
  if (h.has("Read Status")) return "storygraph";
  if (h.has("Shelf") && h.has("Current progress")) return "folio";
  if (h.has("Title")) return "generic";
  return null;
}

/** Goodreads wraps ISBNs as ="0141439513"; keeps only a valid ISBN-10/13. */
export function cleanIsbn(raw: string | undefined): string | null {
  const s = (raw ?? "").replace(/[^\dXx]/g, "").toUpperCase();
  return /^(\d{9}[\dX]|\d{13})$/.test(s) ? s : null;
}

/** "2023/05/14", "2023-5-4 10:00" → "2023-05-14"; anything else → null. */
export function cleanDate(raw: string | undefined): string | null {
  const m = (raw ?? "").match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (!m) return null;
  const iso = `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}

const int = (raw: string | undefined, min: number, max: number) => {
  const n = Number.parseInt((raw ?? "").replace(/[^\d-]/g, ""), 10);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

const rating = (raw: string | undefined) => {
  const n = Math.round(Number.parseFloat(raw ?? ""));
  return n >= 1 && n <= 5 ? n : null;
};

const STATUS: Record<string, Shelf> = {
  read: "finished",
  "currently-reading": "reading",
  "to-read": "want",
  paused: "reading",
  "did-not-finish": "want",
};

function format(raw: string | undefined): BookFormat | undefined {
  const f = (raw ?? "").toLowerCase();
  if (f === "paper" || f.includes("paperback") || f.includes("hardcover")) return "paper";
  if (f === "ebook" || f.includes("digital") || f.includes("kindle")) return "ebook";
  if (f.includes("audio")) return "audio";
  return undefined;
}

/** Maps one CSV record to an import row, or returns a reason it can't be imported. */
export function mapRecord(r: Record<string, string>, source: Source): ImportRow | { error: string } {
  const mapped = mapFields(r, source);
  if ("error" in mapped) return mapped;
  // The API caps text at 500 chars; trim here so one odd row can't fail a whole batch.
  return { ...mapped, title: mapped.title.slice(0, 500), authors: mapped.authors.slice(0, 500) };
}

function mapFields(r: Record<string, string>, source: Source): ImportRow | { error: string } {
  const title = (r["Title"] ?? "").trim();
  if (!title) return { error: "No title" };
  const shelfRaw = (source === "goodreads" ? r["Exclusive Shelf"] : source === "storygraph" ? r["Read Status"] : r["Shelf"] ?? "").trim().toLowerCase();
  const status = STATUS[shelfRaw] ?? "want";

  if (source === "goodreads") {
    return {
      title,
      authors: r["Author"] || "Unknown author",
      isbn: cleanIsbn(r["ISBN13"]) ?? cleanIsbn(r["ISBN"]),
      pageCount: int(r["Number of Pages"], 1, 20000),
      publishedYear: int(r["Original Publication Year"], -3000, 3000) ?? int(r["Year Published"], -3000, 3000),
      status,
      rating: rating(r["My Rating"]),
      finishedAt: status === "finished" ? cleanDate(r["Date Read"]) : null,
      startedAt: null,
    };
  }
  if (source === "storygraph") {
    return {
      title,
      authors: r["Authors"] || "Unknown author",
      isbn: cleanIsbn(r["ISBN/UID"]),
      pageCount: null,
      publishedYear: null,
      status,
      rating: rating(r["Star Rating"]),
      format: format(r["Format"]),
      finishedAt: status === "finished" ? cleanDate(r["Last Date Read"]) : null,
      startedAt: null,
    };
  }
  // Folio export or any CSV with at least a Title column.
  return {
    title,
    authors: r["Author"] || r["Authors"] || "Unknown author",
    isbn: cleanIsbn(r["ISBN"] ?? r["ISBN13"]),
    pageCount: int(r["Pages"], 1, 20000),
    publishedYear: int(r["Year Published"], -3000, 3000),
    status,
    rating: rating(r["My Rating"] ?? r["Rating"]),
    format: format(r["Format"]),
    finishedAt: status === "finished" ? cleanDate(r["Date Finished"]) : null,
    startedAt: status !== "want" ? cleanDate(r["Date Started"]) : null,
  };
}
