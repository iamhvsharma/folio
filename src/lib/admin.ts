import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { auth } from "./auth";
import type { ReadDay } from "./metrics";

const admins = () => (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

/** Signed-in accounts listed in ADMIN_EMAILS get through; everyone else sees a 404. */
export async function requireAdmin() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || !admins().includes(session.user.email.toLowerCase())) notFound();
  return session.user;
}

const rows = <T>(q: SQL) => db.execute(q).then((r) => r.rows as T[]);
const ACCOUNT = (col: string) => sql.raw(`join users a on a.id = ${col} and a.auth_user_id is not null`);
const UTC_DAY = (col: string) => sql.raw(`(${col} at time zone 'UTC')::date`);

export async function getMetrics() {
  const [[readers], newPerDay, [activation], readDays, [social], feedback] = await Promise.all([
    rows<{ total: number; accounts: number; withBooks: number; publicAccounts: number; invited: number }>(sql`
      select count(*)::int as total, count(auth_user_id)::int as accounts,
        count(*) filter (where exists (select 1 from user_books b where b.user_id = u.id))::int as "withBooks",
        count(*) filter (where is_public and auth_user_id is not null)::int as "publicAccounts",
        count(*) filter (where invited_by is not null and auth_user_id is not null)::int as invited
      from users u`),
    rows<{ day: string; total: number; accounts: number }>(sql`
      select d::date::text as day, count(u.id)::int as total, count(u.auth_user_id)::int as accounts
      from generate_series((now() at time zone 'UTC')::date - 29, (now() at time zone 'UTC')::date, interval '1 day') d
      left join users u on ${UTC_DAY("u.created_at")} = d::date
      group by d order by d`),
    // Readers who joined 1–31 days ago, so each had a full first day.
    rows<{ joined: number; onboarded: number; added: number; read: number; all: number }>(sql`
      with c as (
        select u.onboarded_at <= u.created_at + interval '1 day' as onboarded,
          exists (select 1 from user_books b where b.user_id = u.id and b.created_at <= u.created_at + interval '1 day') as added,
          exists (select 1 from reading_sessions s where s.user_id = u.id and s.started_at <= u.created_at + interval '1 day') as read
        from users u where u.created_at between now() - interval '31 days' and now() - interval '1 day'
      )
      select count(*)::int as joined, count(*) filter (where onboarded)::int as onboarded, count(*) filter (where added)::int as added,
        count(*) filter (where read)::int as read, count(*) filter (where onboarded and added and read)::int as all
      from c`),
    rows<ReadDay>(sql`
      select user_id as "userId", ${UTC_DAY("started_at")}::text as day, sum(minutes)::int as minutes
      from reading_sessions group by 1, 2`),
    rows<{ following: number; follows: number; nudges: number; nudgers: number; reactions: number; reactors: number; challengers: number; pushReaders: number; pushDevices: number }>(sql`
      select (select count(distinct x.follower_id) from follows x ${ACCOUNT("x.follower_id")})::int as following, (select count(*) from follows)::int as follows,
        (select count(*) from nudges)::int as nudges, (select count(distinct from_id) from nudges)::int as nudgers,
        (select count(*) from reactions)::int as reactions, (select count(distinct user_id) from reactions)::int as reactors,
        (select count(distinct x.user_id) from challenge_members x ${ACCOUNT("x.user_id")})::int as challengers,
        (select count(distinct x.user_id) from push_subscriptions x ${ACCOUNT("x.user_id")})::int as "pushReaders", (select count(*) from push_subscriptions)::int as "pushDevices"`),
    rows<{ id: string; message: string; page: string | null; mood: number | null; createdAt: string; email: string | null }>(sql`
      select f.id, f.message, f.page, f.mood, f.created_at::text as "createdAt", au.email
      from feedback f left join users u on u.id = f.user_id left join "user" au on au.id = u.auth_user_id
      order by f.created_at desc limit 100`),
  ]);
  return { readers, newPerDay, activation, readDays, social, feedback };
}
