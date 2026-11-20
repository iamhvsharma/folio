# Folio: beyond parity

Goal: Folio is now at Bookella parity, so the next step is to beat it at the problem itself: **helping people actually read more, every day**. Bookella records reading; Folio should actively get you reading, keep you going, and make reading feel rewarding.

Effort: **S** is under 1 hour, **M** is 1–3 hours, **L** is half a day or more.

## Tier 1: habit engine and UX polish (no external keys needed)

| # | Feature | Why it beats Bookella | Effort |
|---|---|---|---|
| D1 | **Onboarding** | 2-step first run: choose yearly and daily goals, then add the first book. It's already in the design but was never built. New users get started in 30 seconds. | S |
| D2 | **Smart daily plan with "finish by" dates** | Set a target date per book (or let Folio suggest one from your yearly goal). Today then says "Read 24 pages of Middlemarch to finish by Dec 5", with on-track or behind status. Turns stats into a plan. | M |
| D3 | **Streak freezes and rest days** | Choose weekly rest days, and earn a freeze for every 7-day streak. One missed day no longer wipes out months of habit, the top reason streak apps lose users. | M |
| D4 | **Deep-focus mode** | Built-in soundscapes (rain, café, fireplace, brown noise) generated in the browser with no audio files. Plus a setting that keeps the screen awake while reading, full-screen and dim modes, and a "one more page" nudge when time's up. | M |
| D5 | **"Finished!" moment** | Finishing a book triggers confetti, a rating, a one-line review, your stats for that book (days, hours, pace), and a "what's next" pick from Want to read. | M |
| D6 | **Command palette (⌘K)** | Search your library, start a session, log pages or add a book from anywhere, using only the keyboard. Desktop power users love it; Bookella is mobile-only. | M |
| D7 | **Year in Review ("Wrapped")** | A story-style recap: books, pages, hours, longest streak, top author, favourite quote, as shareable image cards. Launching in late November is perfect timing for the year-end sharing wave. | M–L |
| D8 | **Installable app and push reminders** | Install Folio from the browser (PWA), with app icons and a launch screen. Reminders can arrive as push notifications, not only email. | M |

## Tier 2: AI reading companion (needs ANTHROPIC_API_KEY)

| # | Feature | Why it beats Bookella | Effort |
|---|---|---|---|
| E1 | **"Previously in…" recap** | Coming back to a book after a break? Get a spoiler-safe recap up to your current page before the session starts. Bookella has nothing like it. | M |
| E2 | **AI "read next" picks** | Recommendations based on your ratings, finished books and want-to-read list, each with a one-line reason. Bookella charges for this. | M |
| E3 | **Photo → quote (OCR)** | Photograph a page, select the lines, and save them as a quote with the page number. Bookella charges for this. | M |
| E4 | **Ask your notes** | "What did I highlight about grief?" searches across all your quotes and notes. | M |

## Tier 3: social and growth

| # | Feature | Effort |
|---|---|---|
| F1 | **Public profile** `/u/handle`: currently reading, yearly goal, heatmap, favourite quotes. Good for SEO and for your portfolio. | M |
| F2 | **Buddy reads and challenges**: read the same book or hit a shared goal with friends, with a light leaderboard | L |
| F3 | **Kindle highlights import**: paste `My Clippings.txt` and the quotes attach to the right books | M |
| F4 | **Insights**: best time of day to read, average session length, pace trend, and fiction vs non-fiction mix | M |

## Recommendation

Build **all of Tier 1 now**: it needs no third-party keys and goes straight at the habit problem. Then do Tier 2 once you have an Anthropic API key, and Tier 3 before the launch push.
