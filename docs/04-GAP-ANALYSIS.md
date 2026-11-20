# Folio vs Bookella: gap analysis

Date: 2026-11-20. Source: bookella.app, the official site and FAQ.
Goal: reach Bookella parity first, then build the improvements, then launch.

## What Bookella is

Bookella is a **reading tracker and home library** app for iPhone, iPad and Android. There is no web app.

**Free plan:**
- Up to 50 books and 3 collections.
- The timer, sessions, goals, notes, loans and scanning have no limits.
- No ads.

**Premium** (monthly, yearly or a one-time lifetime purchase) adds:
- Unlimited books and collections
- Detailed stats
- Photos in notes
- Text recognition (OCR) from photos
- PDF export of notes
- AI book picks

## Already at parity ✅

| Bookella feature | Folio MVP |
|---|---|
| Search books and add them to a library | ✅ Open Library search, 3 shelves |
| Progress plus time-to-finish at your pace | ✅ Progress, pages left, finish-date prediction |
| Reading timer, or log the page you stopped on | ✅ Focus timer plus "Log progress" |
| Yearly and daily goals | ✅ Both, editable |
| Calendar marking every reading day | ✅ 26-week heatmap |
| Notes and quotes with page numbers | ✅ |
| Light and dark themes | ✅ Light, dark and system |
| Ratings | ✅ |

**Already ahead of Bookella:** web access on any screen, a full-screen focus mode with a celebration screen, a pages-per-week chart, a pace marker on the yearly goal, and no install or signup needed to start.

## Status (2026-11-20, branch `feat/phase-a-parity`)

**All of Phase A (A1–A17) is built and tested.** One limit: the A16 Google Books fallback needs `GOOGLE_BOOKS_API_KEY`, because keyless requests are rate-limited. Phases B and C are next.

## Gaps (Bookella has it, Folio doesn't)

Effort: **S** is under 1 hour, **M** is 1–3 hours, **L** is half a day or more.

### Phase A: core parity (needed before launch)

| # | Gap | What it means for us | Effort |
|---|---|---|---|
| A1 | **Accounts and sync** | Sign-in (email magic link and Google) so the library follows the user across devices. Merge the anonymous browser data into the account on first sign-in. Delete-account option. | L |
| A2 | **Add a book by hand** | A form with title, author, pages, format and an uploaded cover photo, for books not in the catalog | M |
| A3 | **E-book and audiobook formats** | A format per book: progress in pages (paper), percent (e-book) or minutes (audiobook). The UI and stats adapt to the format. | M |
| A4 | **Import from Goodreads / StoryGraph CSV** | Upload a CSV, preview every book, confirm, then import shelves, ratings and dates | M |
| A5 | **Export to CSV** | Download the whole library at any time | S |
| A6 | **Collections** | User-made groups ("Summer 2026", "Book club"), separate from the 3 shelves | M |
| A7 | **Places** | Note the shelf or room where each physical book lives | S |
| A8 | **Loans** | Track books lent and borrowed: who, when, due date, and a reminder when one is due | M |
| A9 | **Timer countdown mode** | Set "read for 20 min" and count down, alongside the current count-up timer | S |
| A10 | **Reading reminders** | Pick days and a time and get a reminder (web push, or email as a fallback) | M |
| A11 | **Barcode / ISBN scan** | Scan a book's barcode with the camera and look up its ISBN; then shelf scan (several books in a row) | M |
| A12 | **Curated reading lists** | Discovery lists on the Discover page ("Booker winners", "Start with Le Guin"…) | S–M |
| A13 | **Share a quote as an image card** | Turn any quote into a styled image to download or share | M |
| A14 | **Share a link to a book or collection** | Public read-only link, while the rest of the library stays private | M |
| A15 | **Accent colors** | 8 accent colors on top of light and dark | S |
| A16 | **Better catalog coverage** | Add Google Books as a fallback, ISBN search, and keep titles in each edition's language (Bookella searches 122M books in 28 languages) | M |
| A17 | **"Counts as read" without owning it** | Library loans and audiobooks count toward goals without going on your shelves | S |

### Phase B: Bookella Premium features

| # | Gap | Effort |
|---|---|---|
| B1 | Detailed stats: genres, authors, formats, time of day, month by month | M |
| B2 | Photos in notes | M |
| B3 | Text recognition: photograph a page and turn it into a quote | M |
| B4 | PDF export of a book's notes and quotes | M |
| B5 | AI "what to read next" picks | M |
| B6 | Plans and limits: free up to 50 books and 3 collections, then Premium (Stripe) | L |

### Phase C: platform (later)

| # | Gap | Effort |
|---|---|---|
| C1 | Works offline (installable PWA, queued writes that sync later) | L |
| C2 | App in 20 languages | L |

## Suggested order

1. **A1 accounts.** Everything else (sync, sharing, reminders) depends on it.
2. **Quick wins:** A5 export, A7 places, A9 countdown, A15 accents, A17 counts-as-read.
3. **Library depth:** A2 add by hand, A3 formats, A6 collections, A8 loans.
4. **Getting books in:** A4 import, A11 barcode scan, A16 catalog, A12 reading lists.
5. **Engagement and sharing:** A10 reminders, A13 quote cards, A14 share links.
6. Then Phase B (Premium), then our own improvements from the PRD (AI recap, public profile, challenges, Kindle import), then launch.
