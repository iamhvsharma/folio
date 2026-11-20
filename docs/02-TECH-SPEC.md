# Folio — Technical Spec: MVP scope and roadmap

Stack: **Next.js 15 (App Router, TypeScript)** for UI and API · **PostgreSQL (Neon)** · **Drizzle ORM** · Tailwind + shadcn/ui · lucide-react · deployed on **Vercel**.
One codebase, one deploy, with no separate backend.

---

> **As built (2026-11-20).** These decisions changed during the build:
> - **Next.js 16.4 instead of 15:** middleware is now `src/proxy.ts`. Cache Components are on, so per-user data sits inside `<Suspense>`.
> - **No shadcn/ui:** plain Tailwind 4 components, styled from the design tokens.
> - **Local PostgreSQL 18** with the `pg` driver, instead of Neon. Migrations run with `drizzle-kit generate` and `drizzle-kit migrate`.
> - **TypeScript 6:** TypeScript 7 isn't supported by typescript-eslint yet.
> - **Streak rule:** any day with a saved session of at least 1 minute counts.
> - **Pace:** averaged since the first session if that's newer than 14 days ago.
> - **No `timezone` column on `users`:** it comes from a `folio_tz` cookie.
>
> See `folio/README.md` for the current setup.

## 1. MVP scope (the 1-hour sprint)

| In MVP ✅ | Deferred ⏭ (version) |
|---|---|
| Anonymous user via cookie (no login) | Real auth with Better Auth / Auth.js (v1.1) |
| Search Open Library and add a book to a shelf | Goodreads CSV import (v1.1) |
| Shelves: Reading / Want / Finished | Custom shelves, tags (v1.2) |
| Book detail: progress, status, rating | Quote image cards (v1.1) |
| Session timer (focus mode) and progress log | Ambient sounds (v1.2) |
| Today: goal ring, streak, currently reading | Reminders via email or push (v1.2) |
| Stats: totals + heatmap | Pages/week chart, pace (v1.1) |
| Finish-date prediction (simple pace math) | AI recap and recommendations (v1.2) |
| Notes and quotes (plain list) | Public profile `/u/[handle]` (v1.2) |
| Light/dark theme from design tokens | PWA install and offline (v1.1) |

**Onboarding:** in the MVP the goals default to 24 books/year and 30 min/day and can be edited in Settings. The onboarding screen comes in v1.1.

## 2. Folder structure

```
folio/
├─ drizzle.config.ts
├─ src/
│  ├─ db/
│  │  ├─ schema.ts          # all tables
│  │  └─ index.ts           # drizzle(neon(...)) client
│  ├─ lib/
│  │  ├─ user.ts            # getUserId() from cookie
│  │  ├─ stats.ts           # streak, heatmap, pace (pure fns + 1 test)
│  │  └─ openlibrary.ts     # search() → normalized Book[]
│  ├─ middleware.ts         # sets folio_uid cookie if missing
│  ├─ app/
│  │  ├─ layout.tsx         # app shell: sidebar / bottom tabs, ThemeProvider
│  │  ├─ page.tsx           # Today
│  │  ├─ library/page.tsx
│  │  ├─ discover/page.tsx
│  │  ├─ books/[id]/page.tsx
│  │  ├─ session/[id]/page.tsx   # focus mode
│  │  ├─ stats/page.tsx
│  │  ├─ settings/page.tsx
│  │  └─ api/
│  │     ├─ search/route.ts
│  │     ├─ library/route.ts           # GET, POST
│  │     ├─ library/[id]/route.ts      # PATCH, DELETE
│  │     ├─ sessions/route.ts          # POST
│  │     ├─ notes/route.ts             # POST
│  │     ├─ notes/[id]/route.ts        # DELETE
│  │     ├─ stats/route.ts             # GET
│  │     └─ me/route.ts                # GET, PATCH (goals)
│  └─ components/           # shadcn ui/ + BookCard, ProgressRing, Heatmap, StreakBadge, Timer
└─ design/tokens.css         # from the design artifact → app/globals.css
```

Pages are **Server Components** that query Drizzle directly. The `/api/*` routes handle client mutations and give future mobile or extension clients a clean REST surface.

## 3. Database schema (Drizzle)

```ts
// src/db/schema.ts
import { pgTable, uuid, text, integer, smallint, timestamp, pgEnum, uniqueIndex, index } from "drizzle-orm/pg-core";

export const shelf = pgEnum("shelf", ["want", "reading", "finished"]);
export const noteKind = pgEnum("note_kind", ["note", "quote"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey(),                       // = folio_uid cookie
  yearlyBookGoal: integer("yearly_book_goal").notNull().default(24),
  dailyMinutesGoal: integer("daily_minutes_goal").notNull().default(30),
  timezone: text("timezone").notNull().default("UTC"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const books = pgTable("books", {              // shared catalog cache
  id: uuid("id").primaryKey().defaultRandom(),
  olKey: text("ol_key").notNull().unique(),          // "/works/OL82563W"
  title: text("title").notNull(),
  authors: text("authors").notNull(),                // "A, B"
  coverUrl: text("cover_url"),
  pageCount: integer("page_count"),
  publishedYear: integer("published_year"),
});

export const userBooks = pgTable("user_books", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  bookId: uuid("book_id").notNull().references(() => books.id),
  status: shelf("status").notNull().default("want"),
  currentPage: integer("current_page").notNull().default(0),
  rating: smallint("rating"),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("user_book_uq").on(t.userId, t.bookId)]);

export const sessions = pgTable("reading_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  userBookId: uuid("user_book_id").notNull().references(() => userBooks.id, { onDelete: "cascade" }),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
  endedAt: timestamp("ended_at", { withTimezone: true }).notNull(),
  minutes: integer("minutes").notNull(),
  startPage: integer("start_page").notNull(),
  endPage: integer("end_page").notNull(),
}, (t) => [index("sessions_user_time_idx").on(t.userId, t.startedAt)]);

export const notes = pgTable("notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  userBookId: uuid("user_book_id").notNull().references(() => userBooks.id, { onDelete: "cascade" }),
  kind: noteKind("kind").notNull().default("quote"),
  body: text("body").notNull(),
  page: integer("page"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
```

Streak, heatmap and pace are **computed from `reading_sessions`**, so there are no counters to keep in sync.

## 4. API contract

All routes read `userId` from the `folio_uid` cookie (`lib/user.ts`) and validate bodies with **zod**. Errors return `{ error: string }` with a 4xx status.

| Method | Route | Body / Query | Returns |
|---|---|---|---|
| GET | `/api/search?q=` | q ≥ 2 chars | `Book[]` (normalized Open Library) |
| GET | `/api/library?status=` | optional shelf | `UserBook & { book }[]` |
| POST | `/api/library` | `{ olKey, title, authors, coverUrl?, pageCount?, publishedYear?, status }` | upserts `books`, then upserts `user_books` (a duplicate moves shelf) |
| PATCH | `/api/library/:id` | `{ status?, currentPage?, rating? }` | updated row; sets `startedAt`/`finishedAt` on shelf change |
| DELETE | `/api/library/:id` | — | 204 |
| POST | `/api/sessions` | `{ userBookId, startedAt, endedAt, endPage }` | session; also updates `currentPage`. Sessions under 1 min are rejected. |
| POST | `/api/notes` | `{ userBookId, kind, body, page? }` | note |
| DELETE | `/api/notes/:id` | — | 204 |
| GET | `/api/stats` | — | `{ streak, todayMinutes, booksThisYear, totals, heatmap: {date, minutes}[], pace }` |
| GET/PATCH | `/api/me` | `{ yearlyBookGoal?, dailyMinutesGoal?, timezone? }` | user |

**Open Library proxy** (`lib/openlibrary.ts`):
`https://openlibrary.org/search.json?q=${q}&limit=20&fields=key,title,author_name,cover_i,number_of_pages_median,first_publish_year`
Cover URL: `https://covers.openlibrary.org/b/id/${cover_i}-M.jpg`. Cache with `fetch(..., { next: { revalidate: 86400 } })`.

## 5. Core logic (`lib/stats.ts`)

```ts
// days: sorted unique "YYYY-MM-DD" (user tz) that have ≥1 session
export function streak(days: Set<string>, today: string): number
// start at today (or yesterday if today is empty), walk back while the day is in the set

export function predictFinish(pagesLeft: number, pagesPerDay: number, today: Date): Date | null
// pagesPerDay = pages read in the last 14 days / 14 → null if 0
```
These two functions get one small `vitest` test each (streak edge cases: today empty, gap yesterday).

## 6. Anonymous identity (MVP shortcut)

`middleware.ts`: if the `folio_uid` cookie is missing, set it to `crypto.randomUUID()` (httpOnly, 1 year). `getUserId()` inserts the `users` row on first use (`onConflictDoNothing`).
`// shortcut: data is tied to one browser; upgrade to Better Auth in v1.1 and attach the anon user to the account`

## 7. Environment and scripts

```
DATABASE_URL=postgres://...neon.tech/folio?sslmode=require
```
```json
"db:push": "drizzle-kit push",
"db:studio": "drizzle-kit studio",
"test": "vitest run"
```
Dependencies: `drizzle-orm @neondatabase/serverless zod next-themes` · dev: `drizzle-kit vitest`.

## 8. Roadmap: improving on the MVP

| Version | Theme | Items |
|---|---|---|
| **v1.0 (today)** | Core loop | Everything in §1 ✅ |
| **v1.1 (week 1)** | Keep users | Better Auth (email magic link + Google) and anon→account merge · onboarding · PWA · Goodreads CSV import · pages/week chart · quote image cards (`next/og`) |
| **v1.2 (week 2–3)** | Growth | Public profile `/u/[handle]` + OG images · reminders (Resend email / web push via Vercel Cron) · AI recap and "read next" (Claude API) · custom shelves and tags |
| **v2 (month 2)** | Network and money | Reading buddies and challenges · Kindle clippings import · Folio Plus (Stripe) · browser extension "add this book" |

Schema additions needed later: `accounts`/`auth_sessions` (auth), `users.handle` and `users.isPublic` (profile), `challenges` and `challenge_members` (v2).

## 9. Launch checklist (portfolio and Product Hunt)
- Landing page at `/welcome` with heatmap hero, a 30-second demo GIF and the CTA "Start reading — no signup"
- Product Hunt assets: 5 screenshots taken from the design, maker comment ("Bookella for the web, with focus mode and finish-date prediction")
- Portfolio case study: problem → design → 1-hour MVP → iterations, with metrics
