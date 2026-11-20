import { ImageResponse } from "next/og";
import { HttpError, route } from "@/lib/api";
import { getWrapped } from "@/lib/insights";
import { googleFont } from "@/lib/og-font";
import { getUser } from "@/lib/user";
import { buildSlides, type Slide } from "@/lib/wrapped-slides";

const INK = "#221B16";
const ACCENT = "#C14E25";
const MUTED = "#70655C";

/** A 1080×1920 story-sized share image for one Year-in-review slide (`?s=<slide id>`). */
export const GET = route(async (req: Request) => {
  const id = new URL(req.url).searchParams.get("s") ?? "summary";
  const w = await getWrapped(await getUser());
  const slide = buildSlides(w).find((s) => s.id === id);
  if (!slide) throw new HttpError(404, "Nothing to share for that slide");

  const text = slideText(slide) + slide.kicker.toUpperCase();
  const [serif, serifItalic, sans] = await Promise.all([
    googleFont("Newsreader:wght@400", text + "0123456789f"),
    slide.kind === "quote" ? googleFont("Newsreader:ital,wght@1,400", text + "“”") : null,
    googleFont("Inter:wght@500", text + `Folio ${w.year} in reading`),
  ]);
  const fonts = [
    ...(serif ? [{ name: "Newsreader", data: serif, style: "normal" as const, weight: 400 as const }] : []),
    ...(serifItalic ? [{ name: "Newsreader", data: serifItalic, style: "italic" as const, weight: 400 as const }] : []),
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
          padding: "120px 96px",
          background: "linear-gradient(170deg, #F6E7DC, #FDFBF7 55%, #F1ECE3)",
          color: INK,
          fontFamily: "Inter",
        }}
      >
        <div style={{ display: "flex", fontSize: 36, letterSpacing: 4, color: ACCENT }}>{slide.kicker.toUpperCase()}</div>
        <Body slide={slide} />
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 32, color: MUTED }}>
          <div style={{ display: "flex", width: 52, height: 52, borderRadius: 10, background: ACCENT, color: "#FDFBF7", alignItems: "center", justifyContent: "center", fontFamily: "Newsreader", fontSize: 36 }}>
            f
          </div>
          My {w.year} in reading · Folio
        </div>
      </div>
    ),
    { width: 1080, height: 1920, fonts: fonts.length ? fonts : undefined },
  );
});

function Body({ slide }: { slide: Slide }) {
  if (slide.kind === "quote") {
    const size = slide.body.length > 360 ? 46 : slide.body.length > 200 ? 56 : slide.body.length > 100 ? 68 : 84;
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 48 }}>
        <div style={{ display: "flex", fontSize: size, lineHeight: 1.25, fontFamily: "Newsreader", fontStyle: "italic", letterSpacing: -0.5 }}>“{slide.body}”</div>
        <div style={{ display: "flex", width: 96, height: 4, background: ACCENT, borderRadius: 2 }} />
        <div style={{ display: "flex", fontSize: 36, color: "#4A3F37" }}>{slide.caption}</div>
      </div>
    );
  }
  if (slide.kind === "summary") {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {slide.rows.map((r) => (
          <div key={r.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 32, padding: "26px 0", borderBottom: "2px solid #E4DAD0" }}>
            <span style={{ fontSize: 36, color: MUTED }}>{r.label}</span>
            <span style={{ fontSize: r.value.length > 18 ? 48 : 72, fontFamily: "Newsreader", textAlign: "right" }}>{r.value}</span>
          </div>
        ))}
      </div>
    );
  }
  const len = slide.big.length;
  const size = len <= 5 ? 300 : len <= 9 ? 200 : len <= 18 ? 130 : len <= 40 ? 96 : 72;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 28 }}>
        <span style={{ fontSize: size, lineHeight: 1, fontFamily: "Newsreader", letterSpacing: len <= 9 ? -4 : -1 }}>{slide.big}</span>
        {/* Satori ignores baseline alignment, so lift the unit onto the numeral's baseline by hand. */}
        {slide.unit && <span style={{ fontSize: 64, lineHeight: 1, color: MUTED, paddingBottom: Math.round(size * 0.22) }}>{slide.unit}</span>}
      </div>
      <div style={{ display: "flex", fontSize: 44, lineHeight: 1.35, color: "#4A3F37" }}>{slide.caption}</div>
    </div>
  );
}

/** Every glyph the card draws, so the font subsets cover them. */
function slideText(s: Slide) {
  if (s.kind === "quote") return s.kicker + s.body + s.caption;
  if (s.kind === "summary") return s.kicker + s.rows.map((r) => r.label + r.value).join("");
  return s.kicker + s.big + (s.unit ?? "") + s.caption;
}
