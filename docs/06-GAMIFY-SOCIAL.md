# Folio: gamification and social (phase G)

Goal: Bookella records your reading. Folio should make reading **rewarding**, through progress you can feel, and **social**, through friends who keep you going. Everything here runs on Postgres plus the existing Web Push, so there's no new paid service. AI stays in future scope (see 05, Tier 2).

## G1. Progression: badges, levels, weekly quests

- **Badges (~20)**: unlocked from real reading data, e.g. first session, 7/30/100/365-day streaks, 5/10/25/50/100 books, a 2-hour marathon session, a 100-page day, night owl, early bird, quote collector, all three formats, finishing a book before its target date, joining a challenge. Stored in `user_achievements`. A toast and confetti show when you earn one, and a feed item is posted.
- **XP and levels**: XP is derived (minutes read + 50 per finished book + 5 per note + 100 per completed quest). Levels have reader titles (Page-turner, Bookworm, Bibliophile, …) and a progress bar on Today.
- **Weekly quests**: 3 per ISO week, picked deterministically per reader from a pool ("Read on 5 days", "Save 3 quotes", "Read 150 pages", "One 45-minute session"…). Completions are stored in `quest_completions` and are worth bonus XP.
- Pages: `/achievements` (badge cabinet, level, quests), a level/quest card on Today, and a badge strip on the public profile.

## G2. Friends and activity feed

- **Follow** any reader with a public profile (one-way, no approval, like Strava). You need an account to follow.
- **Activity feed** (`/friends`): started a book, finished one (with rating), badge earned, streak milestone, quest done, from you and the people you follow. Others' items show only while the author's profile is public.
- **Reactions**: one emoji per reader per item (🔥 👏 ❤️ 📚).
- **Notifications**: new followers, reactions on your items, nudges. These are derived from the tables, so there's no extra queue.

## G3. Weekly league and nudges

- **League**: you plus the people you follow, ranked by minutes read this week (Monday to Sunday, each reader's own timezone). Shows a podium and your rank, and last week's winner.
- **Nudge**: for a friend who hasn't read today, send a push ("Maya nudged you: 10 minutes with your book?"). Limited to 1 per pair per day and 10 per sender per day. The recipient also sees a banner on Today.

## G4. Social cold start

- **Invite links** (`/invite/<code>`): accepting makes inviter and invitee follow each other, sets `users.invited_by`, and prompts the invitee to go public. There's an Invite card on /friends with copy and native share.
- **Everyone league**: all public readers ranked by minutes this week. Signed-out visitors see it too, and it's the default tab for readers who follow nobody. When your own feed is empty, "Readers to follow" suggests active public readers.

## G5. Measurement

- `/admin` (gated by `ADMIN_EMAILS`) shows DAU/WAU/MAU, activation, D1/D7/D30 retention by first-read cohort, "reading more" (days and minutes per active reader per week), social and push adoption, and the feedback inbox. It's computed from our own DB.
- A **Feedback** button (sidebar, Settings, ⌘K) writes to `feedback`.
- Optional **PostHog** (`NEXT_PUBLIC_POSTHOG_KEY`) records pageviews and funnel events through `track()` in `src/lib/analytics.ts`, and does nothing when no key is set.

## Data (migrations 0004–0005)

`user_achievements`, `quest_completions`, `follows`, `activities` (+ `activity_kind` enum), `reactions`, `nudges`. `recordActivity()` lives in `src/lib/activity.ts`.

## Free-tier launch (100–200 readers)

See `07-LAUNCH-FREE-TIER.md`: Vercel Hobby, Neon Free (pooled), Resend Free, Web Push (free), cron via cron-job.org / GitHub Actions.

## Future scope

AI companion (05, Tier 2), comments on feed items (needs moderation), reading rooms with live presence (needs a realtime service), seasonal leagues with promotion and relegation.
