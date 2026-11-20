# Launching Folio on free tiers (100–200 readers)

Target: **Vercel Hobby** (app) + **Neon Free** (Postgres) + **Resend Free** (email) + Web Push (free,
no provider) + an external cron (**cron-job.org** or **GitHub Actions**) + Google OAuth / Google Books
(free). Limits below were checked on 2026-11-20. Re-check the source links before launch, because
free tiers change often.

## 1. Stack and headroom

| Service | Free limit | What ~200 readers use (estimate) | Headroom |
|---|---|---|---|
| **Vercel Hobby**: functions | 1M invocations, **4 h Active CPU**, 360 GB-h memory per month; 300 s max duration | ~200 × 50 requests/day ≈ 300k invocations; cron adds 1.5k–3k | Invocations are fine. **Active CPU is the tightest limit.** Quote cards, `/wrapped` and icons render images and use far more CPU than a normal page. |
| **Vercel Hobby**: bandwidth | 100 GB Fast Data Transfer, 10 GB Fast Origin Transfer, 1M CDN requests | A few GB | Large |
| **Vercel Hobby**: cron | **Once per day**, ±59 min precision. A more frequent schedule fails the deploy | Not used (`vercel.json` has no crons) | n/a |
| **Vercel Hobby**: terms | **Personal, non-commercial only.** Commercial means "used for the purpose of financial gain of anyone involved", including paid devs | Free app, no ads or payments: OK | Move to Pro ($20/mo) the day it makes money |
| **Neon Free**: compute | **100 CU-hours per project per month**, min 0.25 CU, scales to zero after 5 min idle (can't be turned off), resumes in a few hundred ms | Each cron run keeps the DB awake ~6 min. At 0.25 CU that's about **36 CU-h/month at */30** or **73 CU-h at */15** before any reader traffic | **Tight. This is the main risk.** Use */30, cap autoscaling at 0.25–0.5 CU, and watch the usage page. |
| **Neon Free**: storage | 1 GB per project | Well under 100 MB (text rows only, covers are URLs) | Large |
| **Neon Free**: egress | 5 GB per month | Well under 1 GB | Large |
| **Neon Free**: connections | Pooled endpoint (PgBouncer, transaction mode): 10,000 client connections | Up to 5 per warm Vercel instance (`src/db/index.ts`) | Large |
| **Resend Free** | **100 emails/day**, 3,000/month, 3 domains, 10 requests/s | Magic links (~5–20/day) plus email reminders for readers who have no push | **Can run out**: 200 daily email reminders would be 2× the daily cap. See §3. |
| **Web Push** (VAPID) | Free, no account (browser vendors' push services) | One push per due reminder | Unlimited for our scale |
| **cron-job.org** | Free, every minute allowed, **30 s request timeout**, custom headers OK, auto-disabled after 25 straight failures | 96 calls/day at */15 | Large |
| **GitHub Actions** | Public repos free. Private repos (Free plan): $12 credit ≈ **2,000 Linux min/month**, each run billed ≥ 1 min. Minimum 5-min schedule, runs can be delayed | */30 ≈ 1,440 min/month (*/15 ≈ 2,880 doesn't fit) | Leaves ~560 min for other CI on a private repo |
| **Google Books API** | Default **1,000 requests/day** per project (check *APIs & Services → Books API → Quotas*). Keyless calls get 0 | Only a fallback after Open Library, cached for 1 day | OK. Ask for a quota increase if you hit 429s. |
| **Google OAuth** | Free | Sign-ins | Unlimited. It also saves Resend quota. |
| **PostHog Cloud Free** (optional) | **1M analytics events/month**, 5k session recordings, 1M feature-flag requests, no card needed. Over the limit, data stops being ingested until next month unless you add a card | Pageviews (no autocapture, no recordings) + ~9 funnel events: ~200 × 40/day ≈ 250k/month | Large. Off unless `NEXT_PUBLIC_POSTHOG_KEY` is set. `/admin` works without it |

Sources:
[Vercel cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing) ·
[Vercel Hobby plan](https://vercel.com/docs/plans/hobby) ·
[Vercel limits](https://vercel.com/docs/limits) ·
[Vercel fair use / commercial use](https://vercel.com/docs/limits/fair-use-guidelines) ·
[Neon pricing](https://neon.com/pricing) ·
[Neon plans](https://neon.com/docs/introduction/plans) ·
[Neon pooling](https://neon.com/docs/connect/connection-pooling) ·
[Neon scale to zero](https://neon.com/docs/introduction/scale-to-zero) ·
[Resend pricing](https://resend.com/pricing) ·
[Resend rate limit](https://resend.com/docs/api-reference/introduction) ·
[PostHog pricing](https://posthog.com/pricing) ·
[cron-job.org FAQ](https://cron-job.org/en/faq/) ·
[GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) ·
[GitHub schedule event](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

If you go over a limit: on Vercel Hobby the feature is **paused for up to 30 days**. On Neon Free the
compute is **suspended until next month** (no data is lost). Resend returns `daily_quota_exceeded` and
sign-in emails stop until the next day.

## 2. Reminders without Vercel Cron

Hobby only allows daily crons, so `vercel.json` has none and something outside Vercel calls
`GET /api/cron/reminders` with `Authorization: Bearer $CRON_SECRET`. The route sends a reminder once
the reader's local time is **≥** their reminder time and stamps `lastReminderOn` with the local day.
So a coarser or late schedule just means reminders arrive up to one interval late, never twice. One
edge case: a reminder set after the last run of the day (e.g. 23:50 with */30 runs) is skipped,
because at 00:00 it is already the next local day. Readers should pick a time before ~23:30.

Pick **one** trigger (running both does no harm, it just wakes the DB more often):

- **cron-job.org (recommended, free, more precise).** Create a job with URL
  `https://<your-domain>/api/cron/reminders`, method GET, schedule every 30 min (15 is OK if Neon has
  room). Under *Advanced → Headers* add `Authorization` = `Bearer <CRON_SECRET>`. Turn on failure
  notifications. The request times out after 30 s. That's fine at this scale, but if a run reports a
  timeout, check the Vercel logs.
- **GitHub Actions.** `.github/workflows/reminders.yml` runs at :07 and :37 each hour. Add repo secrets
  `APP_URL` and `CRON_SECRET`. It only runs from the default branch. On a public repo it stops after
  60 days without commits.

## 3. Email budget

Resend Free is **100/day** and 3,000/month, shared by magic links, reading reminders and loan reminders.
If all 200 readers turned on daily email reminders, that alone would be 200/day. What's in place:

- **Push first.** The cron sends push to a reader's devices and only emails if no device accepted it.
  Every reader who turns on push in Settings stops using email quota.
- **Quota guard.** If Resend answers `daily_quota_exceeded` / `monthly_quota_exceeded`, the run stops
  emailing (push still goes out) instead of failing. The JSON response reports `emailSkipped`.
- **`REMINDER_EMAILS=off`** (optional env var) keeps every email for sign-in links. Reminders then
  go by push only.
- **Enable Google sign-in.** It sends no email at all.

Rule of thumb: magic links should stay well under 100/day. If more than ~70 readers without push have
reminders on, either set `REMINDER_EMAILS=off` or move to Resend Pro.

## 4. Launch checklist

1. **Neon.** Create a project in the region closest to your Vercel functions (Vercel's default is
   `iad1` / US East, so pick AWS us-east-1). In *Connect*, copy two strings:
   - **Pooled** (host contains `-pooler`). This is the app's `DATABASE_URL`.
   - **Direct** (no `-pooler`). Use it only for migrations.

   In compute settings, set autoscaling to **0.25–0.5 CU** to save CU-hours. `sslmode=require` works.
   `pg` prints a harmless SSL warning, and `sslmode=verify-full` silences it.
2. **Run migrations** from your machine, against the **direct** URL (PgBouncer transaction mode doesn't
   suit DDL):
   ```bash
   DATABASE_URL="postgresql://…@ep-xxx.REGION.aws.neon.tech/neondb?sslmode=require" npm run db:migrate
   ```
   A variable set in the shell wins over `.env.local` (Node's `loadEnvFile` doesn't override it). Do this
   before each deploy that adds files to `drizzle/`, and never in the Vercel build: preview builds
   would migrate prod, and Neon would get woken on every build.
3. **Secrets.** `openssl rand -base64 32` twice, once for `BETTER_AUTH_SECRET` and once for `CRON_SECRET`.
   `npx web-push generate-vapid-keys` once for the VAPID pair. Keep these values forever.
4. **Resend.** Add and verify your domain (DNS records), create an API key, and set
   `EMAIL_FROM="Folio <hello@yourdomain.com>"`.
5. **Google OAuth** (Cloud Console → Credentials → Web client). Authorized redirect URI is
   `https://<your-domain>/api/auth/callback/google`. Publish the OAuth consent screen (in
   "Testing" mode only listed test users can sign in). In the same project, enable the Books API and
   create a restricted API key for `GOOGLE_BOOKS_API_KEY`.
6. **Vercel.** Import the repo and set these env vars for Production (and Preview if you use it):
   `DATABASE_URL` (pooled), `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL=https://<your-domain>`,
   `RESEND_API_KEY`, `EMAIL_FROM`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_BOOKS_API_KEY`,
   `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (same value
   as the public key; it's baked in at build, so redeploy after changing it), `CRON_SECRET`, and
   optionally `REMINDER_EMAILS=off`, `ADMIN_EMAILS` (who can open `/admin`) and `NEXT_PUBLIC_POSTHOG_KEY` /
   `NEXT_PUBLIC_POSTHOG_HOST` (analytics, baked in at build). Deploy, then add your custom domain.
7. **External cron.** Set up cron-job.org or the GitHub workflow (§2).
8. **Smoke test** on the production URL:
   - Sign in with a magic link (it arrives from your domain) and with Google.
   - Add a book, log a session, and check that the streak and stats show up.
   - Settings: turn on push and send a test notification.
   - Set a reminder for a couple of minutes from now and wait for the next cron run (or trigger it by hand):
     `curl -H "Authorization: Bearer $CRON_SECRET" https://<your-domain>/api/cron/reminders`
     returns `{"reading":1,…}`, and a request without the header returns 401.
   - Check Neon *Monitoring* (CU-hours), Vercel *Usage* (Active CPU) and Resend *Emails* after day 1 and
     after week 1, and project the month from there.

## 5. When to start paying

| Trigger | Upgrade | Cost |
|---|---|---|
| The app makes money (ads, subscriptions, a paid developer) | Vercel Pro (also gives per-minute crons, so you could move the schedule back into `vercel.json`) | $20/month per seat |
| Neon CU-hours trend past ~80/month, or compute gets suspended | Neon Launch (no minimum, scale to zero still on) | $0.106 per CU-hour, $0.35 per GB-month. ~150 CU-h ≈ $16 |
| Magic links + reminder emails hit 100/day often | Resend Pro | From $20/month (50k emails/month, no daily cap) |
| Vercel Active CPU nears 4 h/month (image routes) | Cache the image routes harder, or move to Pro | Pro includes usage credit |
| Google Books 429s | Ask for a quota increase in Cloud Console | Free |

Before paying: around 500+ active readers, the first thing to give out is Neon compute. Second is
Resend once push adoption stalls.
