import { and, eq, isNull, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";

import type { ActivityKind } from "../db/schema";
import { getBadge, getQuest } from "./achievements";
import { recordActivity } from "./activity";
import { HttpError } from "./api";
import { activityLine, decodeCursor, encodeCursor, isInviteCode, MAX_NUDGES_PER_DAY, newInviteCode, timeAgo } from "./friends-math";
import { sendPush } from "./push";
import { rankMembers } from "./social-math";
import { dayKey } from "./stats";
import type { Reader } from "./user";

export { REACTIONS, type Reaction } from "./friends-math";

const HANDLE = /^[a-z0-9_-]{3,24}$/;
// Display name for a reader; never the email.
const NAME = sql`coalesce(nullif(u.display_name, ''), nullif(au.name, ''), case when u.is_public then '@' || u.handle end, 'Reader')`;

function requireAccount(user: Reader, what: string) {
  if (!user.account) throw new HttpError(403, `Sign in to ${what}`);
}

/** A public reader by handle; 404 otherwise (private profiles don't exist to others). */
async function publicReader(handle: string) {
  const h = handle.trim().replace(/^@/, "").toLowerCase();
  if (!HANDLE.test(h)) throw new HttpError(404, "No public reader with that handle");
  const [row] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(and(eq(schema.users.handle, h), eq(schema.users.isPublic, true)));
  if (!row) throw new HttpError(404, "No public reader with that handle");
  return row;
}

export async function follow(user: Reader, handle: string) {
  requireAccount(user, "follow readers");
  const target = await publicReader(handle);
  if (target.id === user.id) throw new HttpError(400, "You can't follow yourself");
  await db.insert(schema.follows).values({ followerId: user.id, followeeId: target.id }).onConflictDoNothing();
  return followCounts(target.id);
}

export async function unfollow(user: Reader, handle: string) {
  requireAccount(user, "follow readers");
  const target = await publicReader(handle);
  await db.delete(schema.follows).where(and(eq(schema.follows.followerId, user.id), eq(schema.follows.followeeId, target.id)));
  return followCounts(target.id);
}

/** Followers count only readers who could see the profile anyway; following counts only public profiles. */
export async function followCounts(userId: string) {
  const [r] = await db.execute<{ followers: number; following: number }>(sql`
    select
      (select count(*)::int from follows where followee_id = ${userId}) as followers,
      (select count(*)::int from follows f join users u on u.id = f.followee_id where f.follower_id = ${userId} and u.is_public) as following
  `).then((r) => r.rows);
  return r;
}

export async function isFollowing(followerId: string, followeeId: string) {
  const [row] = await db
    .select({ x: sql`1` })
    .from(schema.follows)
    .where(and(eq(schema.follows.followerId, followerId), eq(schema.follows.followeeId, followeeId)));
  return !!row;
}

/** People I follow whose profiles are still public. */
const FOLLOWED = (me: string) => sql`(select f.followee_id from follows f join users fu on fu.id = f.followee_id
  where f.follower_id = ${me} and fu.is_public and fu.handle is not null)`;

/** Items `me` may see: their own, or a followed public reader's. */
const VISIBLE = (me: string) => sql`(a.user_id = ${me} or a.user_id in ${FOLLOWED(me)})`;

export type FeedItem = {
  id: string;
  kind: ActivityKind;
  ago: string;
  isMine: boolean;
  author: { id: string; name: string; handle: string | null };
  book: { title: string; authors: string; coverUrl: string | null } | null;
  text: string;
  rating: number | null;
  reactions: Record<string, number>;
  myReaction: string | null;
};

export const FEED_PAGE = 20;

export async function getFeed(me: string, cursor?: string | null): Promise<{ items: FeedItem[]; next: string | null }> {
  const c = decodeCursor(cursor);
  const rows = await db.execute<{
    id: string;
    kind: ActivityKind;
    data: Record<string, unknown>;
    created_at: Date;
    ts: string;
    user_id: string;
    name: string;
    handle: string | null;
    title: string | null;
    authors: string | null;
    cover_url: string | null;
    reactions: Record<string, number>;
    mine: string | null;
  }>(sql`
    select a.id, a.kind, a.data, a.created_at,
      to_char(a.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as ts,
      a.user_id, ${NAME} as name, case when u.is_public then u.handle end as handle,
      b.title, b.authors, case when b.ol_key like 'manual:%' then null else b.cover_url end as cover_url,
      coalesce((select jsonb_object_agg(x.emoji, x.n) from (
        select r.emoji, count(*)::int as n from reactions r where r.activity_id = a.id group by r.emoji) x), '{}'::jsonb) as reactions,
      (select r.emoji from reactions r where r.activity_id = a.id and r.user_id = ${me}) as mine
    from activities a
    join users u on u.id = a.user_id
    left join "user" au on au.id = u.auth_user_id
    left join books b on b.id = a.book_id
    where ${VISIBLE(me)}
      ${c ? sql`and (a.created_at, a.id) < (${c.ts}::timestamptz, ${c.id}::uuid)` : sql``}
    order by a.created_at desc, a.id desc
    limit ${FEED_PAGE + 1}
  `);
  const page = rows.rows.slice(0, FEED_PAGE);
  const now = new Date();
  const items = page.map((r): FeedItem => {
    const def = r.kind === "badge" ? getBadge(String(r.data.badgeId)) : r.kind === "quest" ? getQuest(String(r.data.questId)) : undefined;
    return {
      id: r.id,
      kind: r.kind,
      ago: timeAgo(new Date(r.created_at), now),
      isMine: r.user_id === me,
      author: { id: r.user_id, name: r.name, handle: r.handle },
      book: r.title ? { title: r.title, authors: r.authors ?? "", coverUrl: r.cover_url } : null,
      text: activityLine(r.kind, r.data, def),
      rating: typeof r.data.rating === "number" ? r.data.rating : null,
      reactions: r.reactions,
      myReaction: r.mine,
    };
  });
  const last = page.at(-1);
  return { items, next: rows.rows.length > FEED_PAGE && last ? encodeCursor(last.ts, last.id) : null };
}

/** Sets or clears my reaction on an activity I can see; 404 for anything else. */
export async function react(user: Reader, activityId: string, emoji: string | null) {
  requireAccount(user, "react");
  if (!/^[0-9a-f-]{36}$/i.test(activityId)) throw new HttpError(404, "That post isn't available");
  const visible = await db.execute(sql`select 1 from activities a where a.id = ${activityId} and ${VISIBLE(user.id)}`);
  if (!visible.rows.length) throw new HttpError(404, "That post isn't available");
  if (emoji) {
    await db
      .insert(schema.reactions)
      .values({ activityId, userId: user.id, emoji })
      .onConflictDoUpdate({ target: [schema.reactions.activityId, schema.reactions.userId], set: { emoji, createdAt: new Date() } });
  } else {
    await db.delete(schema.reactions).where(and(eq(schema.reactions.activityId, activityId), eq(schema.reactions.userId, user.id)));
  }
}

/** Adds the rating to the latest "finished" post for a book (the finish moment rates after finishing). Best-effort. */
export async function rateFinishedActivity(userId: string, bookId: string, rating: number | null) {
  try {
    await db.execute(sql`
      update activities set data = data || jsonb_build_object('rating', ${rating}::int)
      where id = (select id from activities where user_id = ${userId} and book_id = ${bookId} and kind = 'finished'
        order by created_at desc limit 1)
    `);
  } catch (e) {
    console.error("rateFinishedActivity failed", e);
  }
}

export type LeagueMember = {
  userId: string;
  name: string;
  handle: string | null;
  value: number;
  rank: number;
  readToday: boolean;
  nudgedToday: boolean;
  following: boolean;
  isMe: boolean;
};

export type LeagueScope = "friends" | "everyone";

type LeagueRow = {
  user_id: string;
  name: string;
  handle: string | null;
  minutes: number;
  last_week: number;
  read_today: boolean;
  nudged: boolean;
  following: boolean;
};

/** This week's and last week's minutes (Mon–Sun in each reader's own timezone) for the readers matching `where`. */
function leagueRows(user: Reader, where: SQL) {
  const today = dayKey(new Date(), user.timeZone);
  const local = sql`(s.started_at at time zone u.reminder_time_zone)`;
  const week = sql`date_trunc('week', now() at time zone u.reminder_time_zone)`;
  return sql`
    select u.id as user_id, ${NAME} as name, case when u.is_public then u.handle end as handle,
      coalesce(sum(s.minutes) filter (where ${local} >= ${week}), 0)::int as minutes,
      coalesce(sum(s.minutes) filter (where ${local} >= ${week} - interval '7 days' and ${local} < ${week}), 0)::int as last_week,
      coalesce(bool_or(${local}::date = (now() at time zone u.reminder_time_zone)::date), false) as read_today,
      exists(select 1 from nudges n where n.from_id = ${user.id} and n.to_id = u.id and n.day = ${today}::date) as nudged,
      exists(select 1 from follows f where f.follower_id = ${user.id} and f.followee_id = u.id) as following
    from users u
    left join "user" au on au.id = u.auth_user_id
    left join reading_sessions s on s.user_id = u.id and s.started_at > now() - interval '16 days'
    where ${where}
    group by u.id, au.name
  `;
}

const toMember = (me: string) => (r: LeagueRow) => ({
  userId: r.user_id,
  name: r.name,
  handle: r.handle,
  value: r.minutes,
  readToday: r.read_today,
  nudgedToday: r.nudged,
  following: r.following,
  isMe: r.user_id === me,
});

const champion = (me: string, c: { user_id: string; name: string; last_week: number } | undefined | null) =>
  c && c.last_week > 0 ? { name: c.name, minutes: c.last_week, isMe: c.user_id === me } : null;

export type League = { members: LeagueMember[]; me: LeagueMember | null; total: number; lastWeek: { name: string; minutes: number; isMe: boolean } | null };

/**
 * "friends": me + the public readers I follow. "everyone": every public reader who read this week (plus me if I'm public),
 * trimmed to the top 10 and my own row.
 */
export async function getLeague(user: Reader, scope: LeagueScope = "friends"): Promise<League> {
  if (scope === "friends") {
    const rows = await db.execute<LeagueRow>(leagueRows(user, sql`u.id = ${user.id} or u.id in ${FOLLOWED(user.id)}`));
    const members = rankMembers(rows.rows.map(toMember(user.id)));
    const champ = rows.rows.filter((r) => r.last_week > 0).sort((a, b) => b.last_week - a.last_week || a.name.localeCompare(b.name))[0];
    return { members, me: members.find((m) => m.isMe) ?? null, total: members.length, lastWeek: champion(user.id, champ) };
  }
  const rows = await db.execute<LeagueRow & { rank: number; total: number; champ: { user_id: string; name: string; last_week: number } | null }>(sql`
    with l as (${leagueRows(user, sql`u.is_public and u.handle is not null`)}),
    a as (select * from l where minutes > 0 or user_id = ${user.id}),
    r as (select a.*, rank() over (order by minutes desc)::int as rank,
      row_number() over (order by minutes desc, name, user_id) as pos, count(*) over ()::int as total from a)
    select r.*, (select row_to_json(c) from (select user_id, name, last_week from l where last_week > 0
      order by last_week desc, name limit 1) c) as champ
    from r where r.pos <= 10 or r.user_id = ${user.id}
    order by r.pos
  `);
  const members = rows.rows.map((r) => ({ ...toMember(user.id)(r), rank: r.rank }));
  return {
    members,
    me: members.find((m) => m.isMe) ?? null,
    total: rows.rows[0]?.total ?? 0,
    lastWeek: champion(user.id, rows.rows[0]?.champ),
  };
}

/** My invite code, created the first time I need it. */
export async function myInviteCode(user: Reader): Promise<string> {
  requireAccount(user, "invite friends");
  if (user.inviteCode) return user.inviteCode;
  for (let i = 0; ; i++) {
    try {
      const [row] = await db
        .update(schema.users)
        .set({ inviteCode: sql`coalesce(${schema.users.inviteCode}, ${newInviteCode()})` })
        .where(eq(schema.users.id, user.id))
        .returning({ code: schema.users.inviteCode });
      return row.code!;
    } catch (e) {
      const code = (e as { cause?: { code?: string }; code?: string }).cause?.code ?? (e as { code?: string }).code;
      if (code !== "23505" || i >= 2) throw e;
    }
  }
}

/** The account reader behind an invite code, or null. Guests can't invite. */
export async function inviterByCode(code: string) {
  if (!isInviteCode(code)) return null;
  const [row] = await db
    .select({ reader: schema.users, accountName: schema.user.name })
    .from(schema.users)
    .innerJoin(schema.user, eq(schema.user.id, schema.users.authUserId))
    .where(eq(schema.users.inviteCode, code));
  return row ?? null;
}

/** Accepting an invite: inviter and invitee follow each other, and the invitee remembers who brought them. */
export async function acceptInvite(user: Reader, code: string) {
  requireAccount(user, "accept an invite");
  const inviter = await inviterByCode(code);
  if (!inviter) throw new HttpError(404, "That invite link isn't valid");
  const id = inviter.reader.id;
  if (id === user.id) throw new HttpError(400, "That's your own invite link. Send it to a friend!");
  await db.transaction(async (tx) => {
    await tx
      .insert(schema.follows)
      .values([
        { followerId: user.id, followeeId: id },
        { followerId: id, followeeId: user.id },
      ])
      .onConflictDoNothing();
    await tx.update(schema.users).set({ invitedBy: id }).where(and(eq(schema.users.id, user.id), isNull(schema.users.invitedBy)));
  });
  return { needsProfile: !user.isPublic || !user.handle };
}

export type Notification = { kind: "follow" | "reaction" | "nudge"; ago: string; name: string; handle: string | null; emoji: string | null; title: string | null };

/** Derived notifications from the last 14 days: new followers, reactions on my posts, nudges. */
export async function getNotifications(me: string): Promise<Notification[]> {
  const rows = await db.execute<{ kind: Notification["kind"]; at: Date; actor: string; emoji: string | null; title: string | null; name: string; handle: string | null }>(sql`
    with n as (
      select 'follow' as kind, f.created_at as at, f.follower_id as actor, null::text as emoji, null::text as title
        from follows f where f.followee_id = ${me} and f.created_at > now() - interval '14 days'
      union all
      select 'reaction', r.created_at, r.user_id, r.emoji, coalesce(b.title, '')
        from reactions r join activities a on a.id = r.activity_id left join books b on b.id = a.book_id
        where a.user_id = ${me} and r.user_id <> ${me} and r.created_at > now() - interval '14 days'
      union all
      select 'nudge', x.created_at, x.from_id, null, null
        from nudges x where x.to_id = ${me} and x.created_at > now() - interval '14 days'
    )
    select n.kind, n.at, n.actor, n.emoji, n.title, ${NAME} as name, case when u.is_public then u.handle end as handle
    from n join users u on u.id = n.actor left join "user" au on au.id = u.auth_user_id
    order by n.at desc limit 20
  `);
  const now = new Date();
  return rows.rows.map((r) => ({ kind: r.kind, ago: timeAgo(new Date(r.at), now), name: r.name, handle: r.handle, emoji: r.emoji, title: r.title || null }));
}

/** Names of readers who nudged me today (my local day). */
export async function nudgesToday(user: Reader): Promise<string[]> {
  const today = dayKey(new Date(), user.timeZone);
  const rows = await db.execute<{ name: string }>(sql`
    select ${NAME} as name from nudges n join users u on u.id = n.from_id left join "user" au on au.id = u.auth_user_id
    where n.to_id = ${user.id} and (n.created_at at time zone ${user.timeZone})::date = ${today}::date
    order by n.created_at desc
  `);
  return [...new Set(rows.rows.map((r) => r.name))];
}

export async function nudge(user: Reader, toId: string) {
  requireAccount(user, "nudge friends");
  if (toId === user.id) throw new HttpError(400, "You can't nudge yourself");
  const [target] = await db
    .execute<{ id: string; read_today: boolean }>(sql`
      select u.id, exists(select 1 from reading_sessions s where s.user_id = u.id
        and (s.started_at at time zone u.reminder_time_zone)::date = (now() at time zone u.reminder_time_zone)::date) as read_today
      from users u where u.id = ${toId} and u.id in ${FOLLOWED(user.id)}
    `)
    .then((r) => r.rows);
  if (!target) throw new HttpError(404, "You can only nudge public readers you follow");
  if (target.read_today) throw new HttpError(409, "They've already read today");

  const day = dayKey(new Date(), user.timeZone);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.nudges)
    .where(and(eq(schema.nudges.fromId, user.id), eq(schema.nudges.day, day)));
  if (n >= MAX_NUDGES_PER_DAY) throw new HttpError(429, "That's enough nudging for today. Try again tomorrow.");
  const inserted = await db.insert(schema.nudges).values({ fromId: user.id, toId, day }).onConflictDoNothing().returning({ day: schema.nudges.day });
  if (!inserted.length) throw new HttpError(429, "You already nudged them today");

  const [me] = await db.execute<{ name: string }>(sql`select ${NAME} as name from users u left join "user" au on au.id = u.auth_user_id where u.id = ${user.id}`).then((r) => r.rows);
  await sendPush(toId, { title: "Folio", body: `${me?.name ?? "A friend"} nudged you: time for a few pages?`, url: "/", tag: "nudge" }).catch((e) =>
    console.error("Nudge push failed", e),
  );
}

/** Posts "started"/"finished" for a shelf move, skipping repeats of the same post within a day (shelf toggling). */
export async function recordShelfActivity(userId: string, bookId: string, status: "want" | "reading" | "finished", rating?: number | null) {
  if (status === "want") return;
  const kind = status === "reading" ? "started" : "finished";
  const recent = await db
    .execute(sql`select 1 from activities where user_id = ${userId} and book_id = ${bookId} and kind = ${kind} and created_at > now() - interval '1 day'`)
    .catch(() => ({ rows: [] }));
  if (recent.rows.length) return;
  await recordActivity(userId, kind, { bookId, data: kind === "finished" ? { rating: rating ?? null } : {} });
}

/** The reader's current shelf for a catalog key, if the book is already in their library. */
export async function shelfForKey(userId: string, olKey: string) {
  const [row] = await db
    .select({ status: schema.userBooks.status })
    .from(schema.userBooks)
    .innerJoin(schema.books, eq(schema.books.id, schema.userBooks.bookId))
    .where(and(eq(schema.userBooks.userId, userId), eq(schema.books.olKey, olKey)));
  return row?.status ?? null;
}

/** "started" for a book just added (or moved) to the reading shelf from Discover / manual add. */
export async function recordStartedByUserBook(userId: string, userBookId: string) {
  const [ub] = await db.select({ bookId: schema.userBooks.bookId }).from(schema.userBooks).where(eq(schema.userBooks.id, userBookId));
  if (ub) await recordShelfActivity(userId, ub.bookId, "reading");
}
