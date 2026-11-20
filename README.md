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
echo "DATABASE_URL=postgres://$(whoami)@localhost:5432/folio" > .env.local
npm install
npm run db:migrate                               # apply drizzle/ migrations
npm run dev                                      # http://localhost:3000
```

Scripts:
- `npm test`: the logic tests.
- `npm run db:generate`: generate a new migration after you change `src/db/schema.ts`.
- `npm run db:studio`: browse the data.

## How it works

- **Identity (MVP):** `src/proxy.ts` gives each browser an anonymous `folio_uid` cookie. The user row is created on first request (`src/lib/user.ts`). Real accounts come in v1.1.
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

1. Create a Postgres database (for example Neon) and set `DATABASE_URL`.
2. Run `npm run db:migrate` against it.
3. Deploy to Vercel. No other configuration is needed.
