# Folio — Read More, Every Day

**A calm, web-first, open-source reading tracker built around daily habits rather than noisy social feeds.**

Folio turns reading into a sustainable daily loop: set a daily minutes goal, launch a distraction-free focus session with synthesized ambient soundscapes, track progress across paper books, e-books, and audiobooks, and stay on pace with finish-date predictions, streak freezes, and a 26-week reading heatmap.

No app store required, no lock-in, and zero paywalls—start reading immediately as a guest and optionally sync across devices as an installable PWA.

---

## Screenshots

### Today Dashboard
*Daily goal ring, active streak with banked streak freezes, daily page targets with finish-date predictions, yearly goal pace, and XP/quest progress.*

![Folio Today Dashboard](docs/screenshots/today.png)

### Distraction-Free Focus Mode
*Wall-clock reading timer (count-up or countdown presets) in dark focus mode with built-in Web Audio soundscapes (Rain, Café, Fireplace, Brown noise), Screen Wake Lock, and keyboard shortcuts.*

![Folio Focus Mode](docs/screenshots/focus-session.png)

### Library & Stats
*Multi-format shelves (Want to read, Reading, Finished), 26-week reading heatmap, average pace, and a 22-badge achievement cabinet with weekly quests.*

<table>
  <tr>
    <td><img src="docs/screenshots/library.png" alt="Folio Library Shelves" /></td>
    <td><img src="docs/screenshots/stats.png" alt="Folio Reading Stats and Heatmap" /></td>
  </tr>
  <tr>
    <td align="center"><em>Library shelves &amp; progress</em></td>
    <td align="center"><em>Yearly pace, reading insights &amp; 26-week heatmap</em></td>
  </tr>
</table>

<details>
<summary>More screenshots: Achievements, Badges &amp; Weekly Quests</summary>
<br />
<img src="docs/screenshots/achievements.png" alt="Folio Achievements and Weekly Quests" />
</details>

---

## What Folio Does

Most book apps are built like review catalogs from 2010 or lock basic timers behind mobile-only subscriptions. Folio focuses on **getting you reading today**:

### Habit Engine & Daily Focus
- **Daily Minutes Goal & Smart Plan:** Visual goal ring on `/`, plus per-book target finish dates that translate into concrete daily targets (*"Read 9 pages more today to finish by Fri, Jan 1"*).
- **Streaks, Rest Days & Freezes:** Any session of 1 minute or more counts toward your streak. Configure weekly rest days so life doesn't break your habit, and earn a **streak freeze** for every 7-day streak (up to 2 banked).
- **Focus Timer (`/session/[id]`):** Wall-clock timer backed by `localStorage` so refreshes or laptop sleep never lose elapsed time. Supports count-up or 10/20/30/45/60-minute countdowns with a soft Web Audio chime, dim mode, fullscreen, Screen Wake Lock, and keyboard controls (`Space` to pause, `Esc` to end).
- **Zero-Asset Ambient Soundscapes:** Rain, Café, Fireplace, and Brown noise synthesized live in the browser via the Web Audio API (`src/lib/soundscapes.ts`)—no audio files or external streams.

### Library, Formats & Data Ownership
- **Paper, E-book & Audiobook Support:** Track pages (paper), percentage (e-book), or minutes (audiobook) with unified stats.
- **Shelves, Collections & Physical Loans (`/library`, `/loans`):** Organize *Want to read*, *Reading*, and *Finished* shelves, note where books live, track owned vs. borrowed copies, manage lent/borrowed due dates, and share read-only book or collection links (`/s/b/[token]`, `/s/c/[token]`).
- **Fast Book Discovery (`/discover`):** Cached Open Library search with optional Google Books fallback, ISBN lookup, live camera barcode scanning (`barcode-detector`), curated reading lists, and manual entry with custom covers.
- **Zero-Lock-In Import & Export (`/import`):** Import libraries from **Goodreads** and **StoryGraph** CSVs, attach highlights from Kindle `My Clippings.txt`, and export your full library anytime as CSV (`/api/export`).

### Quotes, Stats, Gamification & Social
- **Quotes & Shareable Cards:** Save quotes and notes with page numbers, and render quotes as 1080×1350 shareable PNG cards (`/api/notes/[id]/card`).
- **Reading Stats & Year in Review (`/stats`, `/wrapped`):** 26-week activity heatmap, weekly pages bar chart, pace calculation, time-of-day reading insights, and a story-style Year in Review (`/wrapped`) with downloadable summary cards.
- **Progression & Quests (`/achievements`):** 22 unlockable badges, XP levels (*Bookworm*, etc.), and 3 deterministic weekly quests per ISO week.
- **Friends, Leagues & Challenges (`/friends`, `/challenges`, `/u/[handle]`):** Optional public profiles, one-way follows, invite links (`/invite/[code]`), an activity feed with emoji reactions, weekly reading leagues, reading nudges, and shared buddy-read challenges.

### Guest-First, Self-Hostable & Installable PWA
- **Zero-Friction Start:** Every visitor starts immediately with an anonymous `folio_uid` cookie (`src/proxy.ts`). Signing in later via Better Auth (email magic link or optional Google OAuth) automatically merges the guest library into the account (`src/lib/user.ts`).
- **Installable PWA & Reminders:** Web App Manifest (`src/app/manifest.ts`) + service worker (`public/sw.js`), configurable reading and loan-due reminders via Web Push (VAPID) with email fallback (Resend), command palette (`⌘K`), light/dark/system themes, and 8 accent palettes.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js `16.4` (App Router, Cache Components, `src/proxy.ts`), React `19.3`, TypeScript `6` |
| Styling | Tailwind CSS `4.3` with HSL design tokens (`src/app/globals.css`), `lucide-react`, `sonner` |
| Database | PostgreSQL + Drizzle ORM `0.45` (`drizzle-kit` SQL migrations in `drizzle/`) |
| Auth | Better Auth `1.7` (magic-link email via Resend + optional Google OAuth) |
| Catalog & Validation | Open Library API (cached via `"use cache"`), optional Google Books API, Zod `4.6` |
| Notifications | Web Push (`web-push` + VAPID) & Resend |
| Testing | Vitest `5.1` (9 test suites, 92 unit tests covering stats, CSV/Kindle import, social math, achievements, metrics) |

---

## Codex for Open Source & GPT Astra Roadmap

Folio has been submitted to OpenAI's **[Codex for Open Source](https://openai.com/form/codex-for-oss/)** program. If awarded GPT Astra / Codex for Open Source credits, they will directly accelerate two open-source tracks for Folio:

### 1. Automated Open-Source Maintenance, Testing & Security
- **PR Review & Regression Triage:** Use Codex / GPT Astra on GitHub pull requests to catch subtle edge cases in timezone-aware streak calculations, Drizzle schema migrations, and Next.js Cache Components boundaries.
- **Expanded Test Coverage:** Scale from pure-logic unit tests (`vitest`) to full integration and end-to-end browser test suites covering guest-to-account merges, focus timer persistence, Goodreads/StoryGraph/Kindle imports, and reminder cron safety.
- **Security & Accessibility Audits:** Continuously audit Better Auth session boundaries, share-token scoping, VAPID push endpoints, and WCAG AA contrast/keyboard navigation across themes.

### 2. Shipping Folio's Open-Source AI Reading Companion (Optional, Privacy-First)
As outlined in [`docs/05-BEYOND-PARITY.md`](docs/05-BEYOND-PARITY.md), credits will fund open-source development and evaluation of an optional, self-hostable AI Reading Companion—while keeping Folio's core tracker 100% functional with zero AI keys required:
- **"Previously in…" Spoiler-Safe Recaps:** Returning to a book after weeks away? Summarize key characters and plot threads strictly up to the reader's `currentPage` without spoilers.
- **Thoughtful "Read Next" Picks:** Generate transparent, one-line-reasoned recommendations grounded in a reader's finished ratings, reading pace, and *Want to read* shelf.
- **Page Photo → Quote (OCR):** Snap a physical book page, extract the highlighted passage cleanly, and attach it with its page number.
- **Ask Your Notes:** Natural-language search across all saved quotes, notes, and imported Kindle clippings (e.g., *"What did I highlight about deliberate practice?"*).

---

## Run Locally

### Prerequisites
- Node.js 20+
- PostgreSQL (16+ / 18)

### Setup

```bash
createdb folio                 # Create local PostgreSQL database
cp .env.example .env.local     # Set DATABASE_URL and BETTER_AUTH_SECRET
npm install
npm run db:migrate             # Apply SQL migrations in drizzle/
npm run dev                    # Start dev server (or npm run dev -- -p 3100)
```

> **Note:** Check `.env.example` for optional keys (`RESEND_API_KEY`, `GOOGLE_CLIENT_ID`/`SECRET`, `GOOGLE_BOOKS_API_KEY`, `VAPID_*`, `CRON_SECRET`, `ADMIN_EMAILS`, `NEXT_PUBLIC_POSTHOG_KEY`). Folio runs locally with just `DATABASE_URL` and `BETTER_AUTH_SECRET`.

### Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js development server (Turbopack) |
| `npm run build` | Build production bundle |
| `npm run start` | Start production server |
| `npm test` | Run Vitest unit tests (`92` tests across `9` files) |
| `npm run lint` | Run ESLint |
| `npm run db:generate` | Generate a Drizzle migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | Apply pending migrations |
| `npm run db:studio` | Open Drizzle Studio to inspect tables |

---

## Architecture Overview

- **Identity & Timezone:** `src/proxy.ts` issues an anonymous `folio_uid` HTTP-only cookie for instant guest usage. `src/lib/user.ts` resolves either the Better Auth session or anonymous profile and atomically merges guest books, sessions, notes, and streak freezes on first sign-in. Reading days are bucketed in the reader's `folio_tz` cookie timezone.
- **Source of Truth:** Streaks, heatmaps, XP, weekly leagues, and reading pace (rolling 14-day window or since book start) are derived directly from `reading_sessions` in PostgreSQL so stats never drift out of sync.
- **Server Components + Typed JSON API:** App Router pages query Drizzle directly via `src/lib/queries.ts`; client mutations go through Zod-validated routes under `src/app/api/*`:
  - `/api/search` — Open Library + optional Google Books search
  - `/api/library`, `/api/library/[id]`, `/api/library/manual` — Shelves, progress, format, rating, manual additions
  - `/api/sessions` — Log reading sessions and return updated streak, goal, and quest/badge state
  - `/api/notes`, `/api/notes/[id]/card` — Quotes, notes, and 1080×1350 shareable card generation
  - `/api/import`, `/api/import/kindle`, `/api/export` — CSV & Kindle clippings import/export
  - `/api/collections`, `/api/loans`, `/api/follows`, `/api/feed`, `/api/challenges`, `/api/nudges` — Social & library organization
  - `/api/stats`, `/api/me`, `/api/cron/reminders`, `/api/wrapped/card` — Analytics, settings, reminders, and Year in Review

---

## Deployment

Folio is designed to run on free-tier infrastructure (**Vercel Hobby + Neon Postgres + Resend + GitHub Actions / cron-job.org**). See [`docs/07-LAUNCH-FREE-TIER.md`](docs/07-LAUNCH-FREE-TIER.md) for the complete deployment checklist, including pooled vs. direct Neon connection strings and scheduled reminder setup (`.github/workflows/reminders.yml`).

---

## Documentation

- [`docs/01-PRD.md`](docs/01-PRD.md) — Product requirements and positioning
- [`docs/02-TECH-SPEC.md`](docs/02-TECH-SPEC.md) — Data model and API contracts
- [`docs/05-BEYOND-PARITY.md`](docs/05-BEYOND-PARITY.md) — Habit engine and AI Reading Companion roadmap
- [`docs/06-GAMIFY-SOCIAL.md`](docs/06-GAMIFY-SOCIAL.md) — Badges, XP/levels, quests, leagues, and social design
- [`docs/07-LAUNCH-FREE-TIER.md`](docs/07-LAUNCH-FREE-TIER.md) — Free-tier production deployment guide

---

## Contributing

Contributions, bug reports, and feature ideas are welcome!

1. Fork the repository and create a branch (`git checkout -b feat/your-feature`).
2. Follow the setup steps above and ensure `npm test`, `npm run lint`, and `npm run build` pass before opening a pull request.
3. Keep PRs focused and include screenshots or test coverage for UI and logic changes.
