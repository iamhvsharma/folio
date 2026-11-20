# Folio — 1-Hour MVP Build Plan

Goal: a deployed URL where you can **search a book → add it → run a reading session → see the streak and heatmap**, in the design from the Folio Design artifact.
Spec: see `02-TECH-SPEC.md`. Design: the Folio Design artifact plus `design/tokens.css`.

## Before the timer starts (5 min, not counted)
- [ ] Neon account → create database `folio` → copy `DATABASE_URL`
- [ ] Vercel account linked to GitHub
- [ ] Design artifact open in a tab

## Sprint timeline

| ⏱ | Block | Tasks | Done when |
|---|---|---|---|
| **00–06** | Scaffold | `npx create-next-app@latest folio --ts --tailwind --app --src-dir` · `npx shadcn@latest init` · `npx shadcn@latest add button card input tabs badge progress dialog slider dropdown-menu sonner skeleton` · install `drizzle-orm @neondatabase/serverless zod next-themes` and `-D drizzle-kit vitest` · paste `tokens.css` into `globals.css` · add fonts via `next/font` | `npm run dev` shows the themed blank page |
| **06–12** | DB + identity | `schema.ts` (copy from the spec) · `db/index.ts` · `drizzle.config.ts` · `npm run db:push` · `middleware.ts` cookie · `lib/user.ts` | Tables are visible in `drizzle-kit studio` |
| **12–16** | App shell | `layout.tsx`: sidebar (desktop) / bottom tabs (mobile) and theme toggle | Navigation works between empty pages |
| **16–24** | Discover | `lib/openlibrary.ts` · `/api/search` · `discover/page.tsx` (debounced input, skeleton, results, "Add to shelf" menu) · `POST /api/library` | A searched book shows up in the DB |
| **24–32** | Library + Book detail | `library/page.tsx` (shelf tabs, BookCard grid, empty state) · `books/[id]/page.tsx` (cover, status select, page slider → `PATCH`, rating) | Change page or shelf → it persists |
| **32–40** | Focus session | `session/[id]/page.tsx`: client timer (start/pause, big serif digits) → End → dialog "What page are you on?" → `POST /api/sessions` → toast + redirect | A session row is saved and `currentPage` updates |
| **40–48** | Today dashboard | `lib/stats.ts` (streak, today minutes, predictFinish) + vitest · `page.tsx`: ProgressRing, StreakBadge, currently-reading cards, "Start reading session" CTA, yearly goal card | Ring and streak reflect the session just logged |
| **48–54** | Stats + Notes | `stats/page.tsx`: totals + Heatmap (CSS grid, 26 weeks) · notes list and "Add quote" on book detail | Heatmap shows today's cell filled |
| **54–60** | Ship | `npm run build` · push to GitHub · Vercel import + `DATABASE_URL` env · smoke test the full flow on mobile width | Live URL works end to end |

## Cut list (if you fall behind, drop in this order)
1. Notes and quotes → v1.1
2. Heatmap → totals only
3. Grid/list toggle and sort in Library
4. Settings page (keep the default goals)
5. Finish-date prediction text

**Never cut:** search → add → session → streak. That is the product.

## Definition of done (MVP)
- [ ] Deployed on Vercel with Neon
- [ ] Flow works: add book → session → Today updates
- [ ] Light and dark both match the design
- [ ] Usable at 375 px width
- [ ] `npm test` passes (streak + predictFinish)

## After the sprint: next iterations
1. **Polish pass (1 h):** empty states, loading skeletons, micro-animations (ring fill, streak flame), favicon, OG image
2. **v1.1 (Day 2–3):** auth with anon merge · onboarding · PWA · Goodreads import · quote cards
3. **v1.2 (Week 2):** public profiles · reminders · AI recap and read-next
4. **Launch:** landing page → Product Hunt (Tuesday 12:01 AM PT) → X/LinkedIn build-in-public thread → portfolio case study
