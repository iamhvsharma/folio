// Parser for Kindle's "My Clippings.txt".

export type KindleClip = { kind: "quote" | "note"; body: string; page: number | null; location: number | null };
export type KindleBook = { title: string; authors: string; clips: KindleClip[] };

const SEPARATOR = /^=+\s*$/m;

/** "Eliot, George" → "George Eliot"; "A; B" → "A, B". */
function cleanAuthors(raw: string): string {
  return raw
    .split(";")
    .map((a) => a.trim())
    .filter(Boolean)
    .map((a) => {
      const parts = a.split(",").map((p) => p.trim());
      return parts.length === 2 && parts[0] && parts[1] && !/\s/.test(parts[0]) ? `${parts[1]} ${parts[0]}` : a;
    })
    .join(", ");
}

/** Splits "Title (Author)" on the last balanced parenthesised group. */
export function splitTitleLine(line: string): { title: string; authors: string } {
  const s = line.replace(/^﻿/, "").trim();
  if (s.endsWith(")")) {
    let depth = 0;
    for (let i = s.length - 1; i >= 0; i--) {
      if (s[i] === ")") depth++;
      else if (s[i] === "(" && --depth === 0) {
        const title = s.slice(0, i).trim();
        const authors = cleanAuthors(s.slice(i + 1, -1));
        if (title && authors) return { title, authors };
        break;
      }
    }
  }
  return { title: s, authors: "Unknown author" };
}

/** Parses the whole file. Bookmarks and empty clips are skipped; identical clips are kept once. */
export function parseClippings(text: string): KindleBook[] {
  const books = new Map<string, KindleBook>();
  const seen = new Set<string>();

  for (const chunk of text.replace(/\r\n?/g, "\n").replace(/﻿/g, "").split(SEPARATOR)) {
    const lines = chunk.split("\n").map((l) => l.trim());
    while (lines.length && !lines[0]) lines.shift();
    if (lines.length < 2) continue;

    const meta = lines[1];
    const kindMatch = /your\s+(highlight|note|bookmark)/i.exec(meta);
    if (!kindMatch || kindMatch[1].toLowerCase() === "bookmark") continue;
    const kind = kindMatch[1].toLowerCase() === "note" ? "note" : "quote";

    const body = lines.slice(2).join("\n").trim();
    if (!body) continue;

    const page = /\bpage\s+(\d+)/i.exec(meta);
    const location = /\blocation\s+(\d+)/i.exec(meta);
    const { title, authors } = splitTitleLine(lines[0]);
    const key = title.toLowerCase();

    const dedupe = `${key}\u0000${kind}\u0000${body}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);

    if (!books.has(key)) books.set(key, { title, authors, clips: [] });
    books.get(key)!.clips.push({ kind, body, page: page ? Number(page[1]) : null, location: location ? Number(location[1]) : null });
  }

  return [...books.values()].map((b) => ({
    ...b,
    clips: b.clips.sort((x, y) => (x.location ?? x.page ?? 0) - (y.location ?? y.page ?? 0)),
  }));
}
