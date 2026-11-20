import { ImageResponse } from "next/og";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { HttpError, route } from "@/lib/api";
import { titleHue } from "@/lib/stats";
import { getUser } from "@/lib/user";

const fontCache = new Map<string, ArrayBuffer>();

/** Loads a Google Font subset as TTF (Satori can't read woff2). Falls back to the default font on failure. */
async function googleFont(family: string, text: string): Promise<ArrayBuffer | null> {
  const key = `${family}:${text}`;
  if (fontCache.has(key)) return fontCache.get(key)!;
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(text)}`)).text();
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    const data = await (await fetch(url)).arrayBuffer();
    fontCache.set(key, data);
    return data;
  } catch {
    return null;
  }
}

/** A shareable 1080×1350 image card for one of the reader's quotes or notes. */
export const GET = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await getUser();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Note not found");

  const [row] = await db
    .select({ body: schema.notes.body, kind: schema.notes.kind, page: schema.notes.page, title: schema.books.title, authors: schema.books.authors })
    .from(schema.notes)
    .innerJoin(schema.userBooks, eq(schema.userBooks.id, schema.notes.userBookId))
    .innerJoin(schema.books, eq(schema.books.id, schema.userBooks.bookId))
    .where(and(eq(schema.notes.id, id), eq(schema.userBooks.userId, user.id)));
  if (!row) throw new HttpError(404, "Note not found");

  const quote = row.kind === "quote" ? `“${row.body}”` : row.body;
  const author = row.authors.split(",")[0];
  const caption = `${row.title} — ${author}${row.page != null ? `, p. ${row.page}` : ""}`;
  const size = quote.length > 420 ? 40 : quote.length > 240 ? 50 : quote.length > 120 ? 60 : 72;
  const hue = titleHue(row.title);

  const [serif, sans] = await Promise.all([
    googleFont("Newsreader:ital,wght@1,400", quote + "Folio"),
    googleFont("Inter:wght@500", caption + "Saved with Folio · folio"),
  ]);
  const fonts = [
    ...(serif ? [{ name: "Newsreader", data: serif, style: "italic" as const, weight: 400 as const }] : []),
    ...(sans ? [{ name: "Inter", data: sans, style: "normal" as const, weight: 500 as const }] : []),
  ];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 96,
          background: `linear-gradient(160deg, hsl(${hue} 30% 96%), hsl(40 33% 94%))`,
          color: "#221B16",
        }}
      >
        <div style={{ display: "flex", fontSize: 140, lineHeight: 1, color: "#C14E25", fontFamily: "Newsreader" }}>“</div>
        <div style={{ display: "flex", fontSize: size, lineHeight: 1.25, fontFamily: "Newsreader", fontStyle: "italic", letterSpacing: -0.5 }}>{quote}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ display: "flex", width: 96, height: 4, background: "#C14E25", borderRadius: 2 }} />
          <div style={{ display: "flex", fontSize: 34, fontFamily: "Inter", color: "#4A3F37" }}>{caption}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 26, fontFamily: "Inter", color: "#70655C" }}>
            <div style={{ display: "flex", width: 40, height: 40, borderRadius: 8, background: "#C14E25", color: "#FDFBF7", alignItems: "center", justifyContent: "center", fontFamily: "Newsreader", fontSize: 28 }}>
              f
            </div>
            Saved with Folio
          </div>
        </div>
      </div>
    ),
    { width: 1080, height: 1350, fonts: fonts.length ? fonts : undefined },
  );
});
