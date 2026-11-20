import { cacheLife } from "next/cache";

export type SearchBook = {
  olKey: string;
  title: string;
  authors: string;
  coverUrl: string | null;
  pageCount: number | null;
  publishedYear: number | null;
  isbn: string | null;
};

type OLDoc = {
  key: string;
  title: string;
  author_name?: string[];
  cover_i?: number;
  number_of_pages_median?: number;
  first_publish_year?: number;
  isbn?: string[];
};

type GBVolume = {
  id: string;
  volumeInfo?: {
    title?: string;
    subtitle?: string;
    authors?: string[];
    pageCount?: number;
    publishedDate?: string;
    imageLinks?: { thumbnail?: string; smallThumbnail?: string };
    industryIdentifiers?: { type: string; identifier: string }[];
  };
};

const UA = { "User-Agent": "Folio reading tracker (open-source demo)" };

/** "978-0-14-143951-8" → "9780141439518" when the query is an ISBN-10/13, else null. */
export function asIsbn(q: string): string | null {
  const s = q.replace(/[\s-]/g, "").toUpperCase();
  return /^(\d{9}[\dX]|\d{13})$/.test(s) ? s : null;
}

async function openLibrary(q: string): Promise<SearchBook[]> {
  const url = new URL("https://openlibrary.org/search.json");
  url.searchParams.set("q", q);
  url.searchParams.set("limit", "20");
  url.searchParams.set("fields", "key,title,author_name,cover_i,number_of_pages_median,first_publish_year,isbn");
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Open Library responded ${res.status}`);
  const data = (await res.json()) as { docs: OLDoc[] };
  return data.docs.map((d) => ({
    olKey: d.key,
    title: d.title,
    authors: d.author_name?.slice(0, 3).join(", ") || "Unknown author",
    coverUrl: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg?default=false` : null,
    pageCount: d.number_of_pages_median ?? null,
    publishedYear: d.first_publish_year ?? null,
    isbn: d.isbn?.find((i) => /^\d{13}$/.test(i)) ?? d.isbn?.find((i) => /^(\d{9}[\dX])$/.test(i)) ?? null,
  }));
}

async function googleBooks(q: string): Promise<SearchBook[]> {
  const url = new URL("https://www.googleapis.com/books/v1/volumes");
  url.searchParams.set("q", q);
  url.searchParams.set("maxResults", "20");
  url.searchParams.set("printType", "books");
  // Keyless calls share Google's public daily quota (often exhausted → 429); set a key for reliable fallback.
  if (process.env.GOOGLE_BOOKS_API_KEY) url.searchParams.set("key", process.env.GOOGLE_BOOKS_API_KEY);
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Google Books responded ${res.status}`);
  const data = (await res.json()) as { items?: GBVolume[] };
  return (data.items ?? [])
    .filter((v) => v.volumeInfo?.title && /^[\w-]{4,40}$/.test(v.id))
    .map((v) => {
      const info = v.volumeInfo!;
      const ids = info.industryIdentifiers ?? [];
      const thumb = info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail;
      const cover = thumb ? thumb.replace(/^http:\/\//, "https://").replace("&edge=curl", "") : null;
      const year = Number(info.publishedDate?.slice(0, 4));
      return {
        olKey: `gb:${v.id}`,
        title: info.subtitle && info.title!.length < 40 ? `${info.title}: ${info.subtitle}` : info.title!,
        authors: info.authors?.slice(0, 3).join(", ") || "Unknown author",
        // Only hosts allowed by coverUrlSchema; anything else falls back to the generated cover.
        coverUrl: cover && /^https:\/\/books\.google(usercontent)?\.com\//.test(cover) ? cover : null,
        pageCount: info.pageCount && info.pageCount > 0 ? info.pageCount : null,
        publishedYear: Number.isFinite(year) && year > 0 ? year : null,
        isbn: ids.find((i) => i.type === "ISBN_13")?.identifier ?? ids.find((i) => i.type === "ISBN_10")?.identifier ?? null,
      };
    });
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const dedupeKey = (b: SearchBook) => `${norm(b.title)}|${norm(b.authors.split(",")[0] ?? "")}`;

/** Open Library first; Google Books fills in for ISBNs and thin results. Cached for a day. */
export async function searchOpenLibrary(q: string): Promise<SearchBook[]> {
  "use cache";
  cacheLife("days");

  const isbn = asIsbn(q);
  const settled = await Promise.allSettled([openLibrary(isbn ? `isbn:${isbn}` : q)]);
  let primary = settled[0].status === "fulfilled" ? settled[0].value : null;

  let extra: SearchBook[] = [];
  if (!primary || primary.length < 5 || isbn) {
    extra = await googleBooks(isbn ? `isbn:${isbn}` : q).catch(() => []);
  }
  if (!primary && !extra.length) throw new Error("No catalog is responding");
  primary ??= [];

  // An ISBN lookup should report the scanned ISBN even if the work lists another edition first.
  if (isbn) primary = primary.map((b) => ({ ...b, isbn }));

  const seen = new Set(primary.map(dedupeKey));
  for (const b of extra) {
    const k = dedupeKey(b);
    if (!seen.has(k)) {
      seen.add(k);
      primary.push(isbn ? { ...b, isbn } : b);
    }
  }
  return primary.slice(0, 24);
}
