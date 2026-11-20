// Turns Year-in-review numbers into story slides. Pure, so the /wrapped page and the share-image
// route render the same words, and it unit-tests without the database.
import type { Wrapped } from "./insights";

export type Slide =
  | { id: SlideId; kind: "stat"; kicker: string; big: string; unit?: string; caption: string }
  | { id: "quote"; kind: "quote"; kicker: string; body: string; caption: string }
  | { id: "summary"; kind: "summary"; kicker: string; rows: { label: string; value: string }[] };

type SlideId = "intro" | "books" | "pages" | "streak" | "month" | "author" | "top";
export type AnySlideId = Slide["id"];

const n = (v: number) => v.toLocaleString("en-US");
const plural = (v: number, one: string, many = `${one}s`) => `${n(v)} ${v === 1 ? one : many}`;
const firstAuthor = (authors: string) => authors.split(",")[0].trim();

/** Rounded reading time: minutes under 2 hours, whole hours after that. */
export function timeLabel(minutes: number) {
  return minutes < 120 ? plural(minutes, "minute") : plural(Math.round(minutes / 60), "hour");
}

/** True when there's nothing worth recapping yet. */
export const isEmpty = (w: Wrapped) => w.books === 0 && w.minutes === 0;

/** Story slides in order. Slides without data (no quote, no finished books…) are left out. */
export function buildSlides(w: Wrapped): Slide[] {
  const slides: Slide[] = [
    { id: "intro", kind: "stat", kicker: "Your year in reading", big: String(w.year), caption: `${plural(w.readingDays, "day")} with a book in hand. Here's how it went.` },
  ];

  if (w.books > 0) {
    slides.push({
      id: "books",
      kind: "stat",
      kicker: "You finished",
      big: n(w.books),
      unit: w.books === 1 ? "book" : "books",
      caption: w.topAuthor && w.topAuthor.books > 1 ? `Including ${n(w.topAuthor.books)} by ${w.topAuthor.name}.` : `Every one of them counted.`,
    });
  }

  if (w.pages > 0 || w.minutes > 0) {
    slides.push(
      w.pages > 0
        ? { id: "pages", kind: "stat", kicker: "You turned", big: n(w.pages), unit: w.pages === 1 ? "page" : "pages", caption: `Across ${timeLabel(w.minutes)} of reading.` }
        : { id: "pages", kind: "stat", kicker: "You read for", big: timeLabel(w.minutes), caption: `Across ${plural(w.readingDays, "day")}.` },
    );
  }

  if (w.longestStreak > 1) {
    slides.push({ id: "streak", kind: "stat", kicker: "Your longest streak", big: n(w.longestStreak), unit: "days", caption: "In a row, without missing one." });
  }

  if (w.topMonth && w.topMonth.minutes > 0) {
    slides.push({ id: "month", kind: "stat", kicker: "Your biggest month", big: w.topMonth.name, caption: `${timeLabel(w.topMonth.minutes)} of reading.` });
  }

  if (w.topAuthor && w.topAuthor.books > 1) {
    slides.push({ id: "author", kind: "stat", kicker: "Your most-read author", big: w.topAuthor.name, caption: `${plural(w.topAuthor.books, "book")} this year.` });
  }

  if (w.topBook) {
    const stars = w.topBook.rating ? ` · ${"★".repeat(w.topBook.rating)}` : "";
    slides.push({ id: "top", kind: "stat", kicker: w.topBook.rating ? "Your top-rated book" : "Your latest finish", big: w.topBook.title, caption: `${firstAuthor(w.topBook.authors)}${stars}` });
  }

  if (w.quote) {
    const page = w.quote.page != null ? `, p. ${w.quote.page}` : "";
    slides.push({ id: "quote", kind: "quote", kicker: "A line you kept", body: w.quote.body, caption: `${w.quote.title} — ${firstAuthor(w.quote.authors)}${page}` });
  }

  slides.push({
    id: "summary",
    kind: "summary",
    kicker: `${w.year} in books`,
    rows: [
      { label: "Books", value: n(w.books) },
      { label: "Pages", value: n(w.pages) },
      { label: "Hours", value: n(w.hours) },
      { label: "Reading days", value: n(w.readingDays) },
      { label: "Longest streak", value: plural(w.longestStreak, "day") },
      ...(w.topAuthor ? [{ label: "Top author", value: w.topAuthor.name }] : []),
    ],
  });

  return slides;
}
