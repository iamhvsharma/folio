import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// 2 KB subset of Newsreader Italic containing only "f" (read once at module load).
const fFont = readFileSync(join(process.cwd(), "public/fonts/newsreader-italic-f.ttf"));

/** The Folio mark: a terracotta rounded square with a serif italic "f". `padded` leaves room for maskable crops. */
export function appIcon(size: number, { rounded = true, padded = false } = {}) {
  const tile = padded ? size * 0.8 : size;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: padded ? "#C14E25" : "transparent" }}>
        <div
          style={{
            width: tile,
            height: tile,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#C14E25",
            borderRadius: rounded && !padded ? size * 0.22 : 0,
            color: "#FDFBF7",
            fontFamily: "Newsreader",
            fontStyle: "italic",
            fontSize: tile * 0.78,
            lineHeight: 1,
            paddingBottom: tile * 0.06,
          }}
        >
          f
        </div>
      </div>
    ),
    { width: size, height: size, fonts: [{ name: "Newsreader", data: fFont, style: "italic", weight: 500 }] },
  );
}
