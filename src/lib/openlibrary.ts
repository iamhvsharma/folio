import { cacheLife } from "next/cache";

export type SearchBook = {
  olKey: string;
  title: string;
  authors: string;
  coverUrl: string | null;
  pageCount: number | null;
  publishedYear: number | null;
};

type OLDoc = {
  key: string;
  title: string;
  author_name?: string[];
  cover_i?: number;
  number_of_pages_median?: number;
  first_publish_year?: number;
};

export async function searchOpenLibrary(q: string): Promise<SearchBook[]> {
  "use cache";
  cacheLife("days");

  const url = new URL("https://openlibrary.org/search.json");
  url.searchParams.set("q", q);
  url.searchParams.set("limit", "20");
  url.searchParams.set("fields", "key,title,author_name,cover_i,number_of_pages_median,first_publish_year");

  const res = await fetch(url, {
    headers: { "User-Agent": "Folio reading tracker (open-source demo)" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Open Library responded ${res.status}`);
  const data = (await res.json()) as { docs: OLDoc[] };

  return data.docs.map((d) => ({
    olKey: d.key,
    title: d.title,
    authors: d.author_name?.slice(0, 3).join(", ") || "Unknown author",
    coverUrl: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg?default=false` : null,
    pageCount: d.number_of_pages_median ?? null,
    publishedYear: d.first_publish_year ?? null,
  }));
}
