import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";

import type { ChallengeKind } from "../db/schema";
import { HttpError } from "./api";
import { progressPercent, rankMembers } from "./social-math";

export { KIND_LABEL, progressPercent, rankMembers } from "./social-math";

export type Challenge = typeof schema.challenges.$inferSelect;

/** A challenge the reader belongs to; 404 otherwise (non-members can't tell it exists). */
export async function memberChallenge(userId: string, id: string): Promise<Challenge> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "Challenge not found");
  const [row] = await db
    .select({ c: schema.challenges })
    .from(schema.challenges)
    .innerJoin(schema.challengeMembers, eq(schema.challengeMembers.challengeId, schema.challenges.id))
    .where(and(eq(schema.challenges.id, id), eq(schema.challengeMembers.userId, userId)));
  if (!row) throw new HttpError(404, "Challenge not found");
  return row.c;
}

export async function listMyChallenges(userId: string) {
  const rows = await db.execute<{
    id: string;
    name: string;
    kind: ChallengeKind;
    target: number | null;
    starts_on: string;
    ends_on: string;
    owner_id: string;
    members: number;
    book_title: string | null;
  }>(sql`
    select c.id, c.name, c.kind, c.target, c.starts_on::text, c.ends_on::text, c.owner_id,
      (select count(*)::int from challenge_members m2 where m2.challenge_id = c.id) as members,
      b.title as book_title
    from challenges c
    join challenge_members m on m.challenge_id = c.id and m.user_id = ${userId}
    left join books b on b.id = c.book_id
    order by c.ends_on desc, c.created_at desc
  `);
  return rows.rows;
}

/** Leaderboard: each member's progress value in the challenge's unit. */
export async function challengeLeaderboard(c: Challenge) {
  // Each member's own reminder timezone decides which local day a session falls on.
  const local = sql`(s.started_at at time zone u.reminder_time_zone)::date`;
  const inRange = sql`${local} between ${c.startsOn}::date and ${c.endsOn}::date`;
  const value =
    c.kind === "minutes"
      ? sql`coalesce((select sum(s.minutes) from reading_sessions s where s.user_id = u.id and ${inRange}), 0)`
      : c.kind === "pages"
        ? sql`coalesce((select sum(case s.format
              when 'paper' then greatest(s.end_page - s.start_page, 0)
              when 'ebook' then round(greatest(s.end_page - s.start_page, 0) * coalesce(bk.page_count, 0) / 100.0)
              else 0 end)
            from reading_sessions s join user_books ub on ub.id = s.user_book_id join books bk on bk.id = ub.book_id
            where s.user_id = u.id and ${inRange}), 0)`
        : c.kind === "books"
          ? sql`(select count(*) from user_books ub where ub.user_id = u.id and ub.status = 'finished'
              and (ub.finished_at at time zone u.reminder_time_zone)::date between ${c.startsOn}::date and ${c.endsOn}::date)`
          : sql`coalesce((select case when ub.status = 'finished' then 100
              else round(100.0 * ub.current_page / nullif(coalesce(ub.total,
                case ub.format when 'ebook' then 100 when 'paper' then bk.page_count end), 0)) end
            from user_books ub join books bk on bk.id = ub.book_id
            where ub.user_id = u.id and ub.book_id = ${c.bookId}), 0)`;

  const rows = await db.execute<{ user_id: string; name: string; value: string | number }>(sql`
    select u.id as user_id, coalesce(nullif(u.display_name, ''), nullif(au.name, ''), 'Reader') as name, (${value})::int as value
    from challenge_members m
    join users u on u.id = m.user_id
    left join "user" au on au.id = u.auth_user_id
    where m.challenge_id = ${c.id}
  `);
  return rankMembers(rows.rows.map((r) => ({ userId: r.user_id, name: r.name, value: Number(r.value) || 0 }))).map((m) => ({
    ...m,
    percent: progressPercent(c.kind, m.value, c.target),
  }));
}
