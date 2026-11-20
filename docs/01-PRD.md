# Folio — Product Requirements Document (PRD)

> **Read more, every day.** A beautiful web reading tracker built around habits rather than reviews.
> Status: Draft v1 · Date: 2026-11-20 · Owner: Harsh

---

## 1. Source product we are improving on

| | |
|---|---|
| **Reference** | **Bookella** on Product Hunt, launched 2026-11-20 |
| **Tagline** | "A reading tracker that helps you read more" |
| **Traction** | #4 Product of the Day, ~100 upvotes on launch day (featured in the "Build for Good with Cloud Run" track) |
| **Platforms** | Android and iOS only, **no web app** |
| **Category tags** | Productivity, Android, iOS |

> Note: Product Hunt's bot check blocked the product page. Bookella's feature list below comes from its tagline, category and the standard features of this category. Check it against the live app before marketing claims go out.

**What Bookella does (inferred):** tracks the books you are reading and turns reading into a daily habit through goals, streaks and progress tracking.

**Why copy it and build on it:**
- The problem is proven and the launch shows current demand.
- Mobile-only leaves a **web and desktop gap**. Many people read on Kindle or paper next to a laptop, and web is easier to share (public profiles, SEO).
- The core is small: books, shelves, sessions and stats. A strong v1 can ship in a day, and the UI is where we can stand out.

## 2. Problem

People *want* to read more but don't. The reasons:
1. **There's no habit loop.** Reading has no visible daily goal, streak or feedback the way fitness or Duolingo does.
2. **Progress is invisible.** "Where was I? How long until I finish?" goes unanswered, so books stay half-read.
3. **Existing tools are about reviews, not habits.** Goodreads is a social catalog built on a 2010 UI. StoryGraph is analytics-heavy. Neither is designed to get you reading *today*.

## 3. Target users

| Persona | Need |
|---|---|
| **The Resolver** (25–40, set a "24 books this year" goal) | Track the yearly goal and know if they are on pace |
| **The Habit Builder** (students, professionals) | 20–30 min/day, streaks, gentle accountability |
| **The Highlighter** (non-fiction readers) | Save quotes and notes with page numbers so they come back to them |

## 4. Goals and success metrics

| Goal | Metric (first 30 days after launch) |
|---|---|
| Activation | ≥ 60% of new users add 1 book + log 1 session on day 0 |
| Habit | D7 retention ≥ 25%; median streak among active users ≥ 4 days |
| Value | ≥ 30% of active users finish at least one book within 30 days |
| Growth | Product Hunt launch Top 5 of the day; 500 signups |

## 5. Feature set (full product vision)

### 5.1 Core: what Bookella-class apps provide
| # | Feature | Description |
|---|---|---|
| F1 | **Book search and add** | Search a public catalog (Open Library) by title, author or ISBN. Add a book to a shelf. |
| F2 | **Shelves** | *Want to read*, *Reading* and *Finished*, with counts, sort and grid/list views |
| F3 | **Progress tracking** | Current page out of total pages, percentage, pages left |
| F4 | **Reading sessions** | Start/pause/stop timer. At the end, enter the current page. Pages read and minutes are logged. |
| F5 | **Daily goal and streaks** | Daily minutes goal (ring); a streak counts consecutive days with ≥ 1 session |
| F6 | **Yearly goal** | "Read N books in 2026" with on-pace / behind indicator |
| F7 | **Stats** | Totals (books, pages, hours), pages per week, average pace, longest streak |
| F8 | **Ratings** | 1–5 stars when a book is finished |

### 5.2 Folio's improvements: how we beat it
| # | Feature | Why it's better |
|---|---|---|
| X1 | **Web-first, installable PWA** | Works on laptop, tablet and phone; no app store needed |
| X2 | **Focus mode** | Full-screen, distraction-free session timer with soft ambience. The session *is* the product. |
| X3 | **Finish-date prediction** | "At your pace you'll finish by Thu, Nov 27." Turns stats into motivation. |
| X4 | **Reading heatmap** | GitHub-style calendar of daily minutes; very shareable |
| X5 | **Quotes and notes** | Capture quotes with a page number; turn a quote into a shareable image card (v1.1) |
| X6 | **Goodreads / StoryGraph CSV import** | Removes switching cost (v1.1) |
| X7 | **Public profile page** `/u/harsh` | Currently reading, year progress, heatmap; good for SEO and sharing (v1.2) |
| X8 | **AI "read next" and book recap** | Recommendations from your finished books plus a "previously in this book" recap when you come back (v1.2) |
| X9 | **Reading buddies and challenges** | Shared goal with friends, e.g. "Read 20 min/day in December" (v2) |
| X10 | **Kindle highlights import** | Paste `My Clippings.txt` and the quotes are attached automatically (v2) |
| X11 | **Gentle reminders** | Email or web push at your chosen reading time if the streak is at risk (v1.2) |

### 5.3 User flows
1. **First run:** set yearly goal and daily minutes → search → add first book to *Reading* → Today dashboard.
2. **Daily loop:** Today → "Start reading session" → focus timer → End → "What page are you on?" → streak and ring update → celebration.
3. **Finish a book:** progress reaches the last page → prompt "Finished? Rate it" → moves to *Finished* → yearly goal +1.
4. **Capture:** Book detail → "Add quote" → text + page → saved under the book.

## 6. Functional requirements (MVP-relevant)
- FR1 Search returns results in < 1.5 s (proxied Open Library, cached 24 h).
- FR2 A user can hold a book on exactly one shelf at a time. Adding a duplicate moves it instead.
- FR3 `current_page` is clamped to `[0, page_count]`. Reaching `page_count` offers to mark the book finished.
- FR4 A session stores start/end time, minutes, start/end page. Sessions under 1 min are discarded.
- FR5 Streak = consecutive calendar days (user timezone) with ≥ 1 session, counted back from today, or from yesterday if nothing has been logged yet today.
- FR6 Data is scoped to the user. MVP identity is an anonymous device cookie. Real auth comes in v1.1.

## 7. Non-functional requirements
- Lighthouse ≥ 90 performance and accessibility; WCAG AA contrast; full keyboard support for the timer.
- Light and dark themes.
- Mobile-responsive (bottom tab bar under 768 px).
- Free-tier hosting: Vercel + Neon Postgres.

## 8. Out of scope (for now)
Social feed, reviews or comments, a book marketplace or affiliate store, native mobile apps, audiobooks.

## 9. Competitive landscape
| Product | Strength | Gap Folio exploits |
|---|---|---|
| Bookella | Habit focus, fresh launch | Mobile-only |
| Goodreads | Huge catalog and network | Dated UI, no habit loop |
| StoryGraph | Deep stats, mood tags | Busy UI, weak session timer |
| Bookly | Session timer | Mobile-only, paywall-heavy |
| Literal | Beautiful, social | Weak on goals and streaks |

**Positioning:** *"The most beautiful way to build a reading habit, on any screen."*

## 10. Monetization (later)
Free core. **Folio Plus** (~$3/mo): AI recaps and recommendations, unlimited quote cards, advanced stats, CSV export, custom themes.
