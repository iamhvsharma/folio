# Folio: read more, every day

A calm, web-first reading tracker:
- Daily minutes goal and streaks
- Distraction-free focus sessions
- A finish-date prediction for every book
- Quotes and notes
- A yearly reading heatmap

## Stack

| | |
|---|---|
| App | Next.js 16.4 (App Router, Cache Components, `proxy.ts`), React 19.3, TypeScript 6 |
| Styling | Tailwind CSS 4.3 with the design tokens in `src/app/globals.css`; lucide-react icons; sonner toasts |
| Data | PostgreSQL 18 with Drizzle ORM 0.45 and drizzle-kit (SQL migrations in `drizzle/`) |
| Catalog | Open Library search API (cached for 1 day with `"use cache"`) |
| Tests | Vitest 5 (`src/lib/stats.test.ts`) |

## Run locally

```bash
createdb folio                                   # PostgreSQL 18 running locally
cp .env.example .env.local                       # then fill in DATABASE_URL and BETTER_AUTH_SECRET
npm install
npm run db:migrate                               # apply drizzle/ migrations
npm run dev                                      # http://localhost:3000
```

Scripts:
- `npm test`: the logic tests.
- `npm run db:generate`: generate a new migration after you change `src/db/schema.ts`.
- `npm run db:studio`: browse the data.

## Features

- **Accounts:** magic-link email sign-in (and Google when configured). A guest library merges into the account on first sign-in, and accounts can be deleted from Settings.
- **Library:** shelves, collections (shareable), places (where each book lives), owned or borrowed flag, loans with due dates.
- **Formats:** paper (pages), e-book (percent), audiobook (minutes). Stats convert e-book progress to pages and ignore audiobook minutes.
- **Getting books in:** Open Library search with a Google Books fallback, ISBN search, barcode scan, curated reading lists, add by hand with a cover photo, Goodreads / StoryGraph CSV import, CSV export.
- **Reading:** focus timer with count-up or countdown, daily and yearly goals, streaks, heatmap, finish-date prediction.
- **Sharing:** public read-only links for a book or a collection; quotes as 1080×1350 image cards.
- **Reminders:** reading reminders on chosen days and times, plus loan-due reminders, by push (email as fallback). `/api/cron/reminders` is called every 15–30 minutes by an external cron (cron-job.org or `.github/workflows/reminders.yml`).
- **Look:** light, dark or system theme, and 8 accent colors.

## How it works

- **Identity:** `src/proxy.ts` gives each browser an anonymous `folio_uid` cookie. With a Better Auth session, `getUser()` (`src/lib/user.ts`) uses the account's reader and merges the guest's data into it.
- **Timezone:** the browser stores its timezone in a `folio_tz` cookie. The server groups reading days in that zone.
- **Streak:** a day counts if it has at least one saved session of 1 minute or more. A streak runs back from today, or from yesterday if you haven't read yet today.
- **Pace and finish date:** pages per day over the last 14 days, or since your first session on the book if that's more recent.
- **Session timer:** works from wall-clock time and is saved in `localStorage`, so a refresh or a sleeping laptop never loses time.

## API

The pages read the database directly. Client-side changes go through these JSON routes. All are scoped to the cookie's reader and validated with zod.

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/search?q=` | Open Library search; each result shows its shelf if already added |
| GET / POST | `/api/library` | List books; add a book to a shelf (adding it again moves it) |
| PATCH / DELETE | `/api/library/:id` | Change shelf, page or rating; remove the book |
| POST | `/api/sessions` | Log a session (`minutes`, `endPage`); returns streak and goal state |
| POST / DELETE | `/api/notes`, `/api/notes/:id` | Add or delete a quote or note |
| GET | `/api/stats` | Overview: streak, goals, heatmap, weekly pages |
| GET / PATCH | `/api/me` | Read or update goals |

## Deploy

Free-tier launch (Vercel Hobby + Neon + Resend + external cron): follow
[`docs/07-LAUNCH-FREE-TIER.md`](docs/07-LAUNCH-FREE-TIER.md). In short:

1. Create a Neon project. Set `DATABASE_URL` in Vercel to the **pooled** connection string.
2. Run migrations from your machine with the **direct** string: `DATABASE_URL="<direct url>" npm run db:migrate`.
3. Set the env vars from `.env.example` in Vercel and deploy.
4. Point cron-job.org (or the GitHub workflow) at `/api/cron/reminders` with `Authorization: Bearer $CRON_SECRET`.
