import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { recordActivity } from "./activity";
import { BADGES, getBadge, isoWeekKey, levelFor, questsForWeek, XP, xpFor, type Snapshot, type WeekStats } from "./achievements";
import { getDaily } from "./queries";
import { dayKey, isRestDay, longestStreak, weekdayIndex, weekOf } from "./stats";
import type { Reader } from "./user";

const { userAchievements, questCompletions, streakFreezeDays } = schema;

type ProgressUser = Pick<Reader, "id" | "timeZone" | "restDays">;

async function loadStats(user: ProgressUser, monday: string): Promise<{ snapshot: Snapshot; week: WeekStats }> {
  const tz = user.timeZone;
  const [daily, frozenRows, agg] = await Promise.all([
    getDaily(user.id, tz),
    db.select({ day: streakFreezeDays.day }).from(streakFreezeDays).where(eq(streakFreezeDays.userId, user.id)),
    db.execute<Record<string, number | boolean | string[]>>(sql`
      with s as (select minutes, format::text as format, user_book_id, started_at at time zone ${tz} as local from reading_sessions where user_id = ${user.id}),
      n as (select n.kind, n.created_at at time zone ${tz} as local from notes n join user_books ub on ub.id = n.user_book_id where ub.user_id = ${user.id}),
      f as (select target_date, finished_at at time zone ${tz} as local from user_books where user_id = ${user.id} and status = 'finished')
      select
        (select count(*)::int from s) as sessions,
        (select coalesce(sum(minutes), 0)::int from s) as minutes,
        (select coalesce(max(minutes), 0)::int from s) as longest_session,
        (select coalesce(bool_or(extract(hour from local) >= 22 or extract(hour from local) < 4), false) from s) as night_owl,
        (select coalesce(bool_or(extract(hour from local) between 5 and 7), false) from s) as early_bird,
        (select coalesce(array_agg(distinct format), '{}') from s) as formats,
        (select count(*)::int from n) as notes,
        (select count(*)::int from n where kind = 'quote') as quotes,
        (select count(*)::int from f) as finished,
        (select count(*)::int from f where target_date is not null and local::date <= target_date) as finished_on_time,
        (select count(*)::int from (select challenge_id from challenge_members where user_id = ${user.id}
          union select id from challenges where owner_id = ${user.id}) c) as challenges,
        (select count(*)::int from quest_completions where user_id = ${user.id}) as quests,
        (select count(*)::int from s where local >= ${monday}::timestamp) as w_sessions,
        (select coalesce(max(minutes), 0)::int from s where local >= ${monday}::timestamp) as w_longest,
        (select count(distinct user_book_id)::int from s where local >= ${monday}::timestamp) as w_books,
        (select count(*)::int from n where local >= ${monday}::timestamp) as w_notes,
        (select count(*)::int from n where kind = 'quote' and local >= ${monday}::timestamp) as w_quotes,
        (select count(*)::int from f where local >= ${monday}::timestamp) as w_finished
    `),
  ]);
  const r = agg.rows[0] as Record<string, number> & { night_owl: boolean; early_bird: boolean; formats: string[] };
  const frozen = new Set(frozenRows.map((x) => x.day));
  const read = daily.filter((d) => d.minutes > 0);
  const thisWeek = read.filter((d) => d.day >= monday);
  return {
    snapshot: {
      sessions: r.sessions,
      minutes: r.minutes,
      longestSession: r.longest_session,
      finished: r.finished,
      finishedOnTime: r.finished_on_time,
      notes: r.notes,
      quotes: r.quotes,
      longestStreak: longestStreak(
        read.map((d) => d.day),
        (d) => isRestDay(user.restDays, d) || frozen.has(d),
      ).length,
      bestDayPages: Math.max(0, ...daily.map((d) => d.pages)),
      nightOwl: r.night_owl,
      earlyBird: r.early_bird,
      formats: r.formats,
      challenges: r.challenges,
      quests: r.quests,
    },
    week: {
      minutes: thisWeek.reduce((s, d) => s + d.minutes, 0),
      pages: thisWeek.reduce((s, d) => s + d.pages, 0),
      days: thisWeek.length,
      weekendDays: thisWeek.filter((d) => weekdayIndex(d.day) >= 5).length,
      sessions: r.w_sessions,
      longestSession: r.w_longest,
      quotes: r.w_quotes,
      notes: r.w_notes,
      finished: r.w_finished,
      books: r.w_books,
    },
  };
}

/** Loads everything, records new unlocks, and returns both the full state and what's new. */
async function evaluate(user: ProgressUser, gainedXp: number) {
  const today = dayKey(new Date(), user.timeZone);
  const monday = weekOf(today)[0];
  const weekKey = isoWeekKey(monday);
  const [{ snapshot, week }, owned, doneRows] = await Promise.all([
    loadStats(user, monday),
    db.select({ badgeId: userAchievements.badgeId, unlockedAt: userAchievements.unlockedAt }).from(userAchievements).where(eq(userAchievements.userId, user.id)),
    db
      .select({ questId: questCompletions.questId })
      .from(questCompletions)
      .where(sql`${questCompletions.userId} = ${user.id} and ${questCompletions.week} = ${weekKey}`),
  ]);
  // First-ever check: record what the reader already earned without celebrating or posting it.
  const backfill = owned.length === 0;
  const unlockedAt = new Map(owned.map((o) => [o.badgeId, o.unlockedAt]));
  const done = new Set(doneRows.map((d) => d.questId));
  const quests = questsForWeek(user.id, weekKey);

  const dueBadges = BADGES.filter((b) => !unlockedAt.has(b.id) && b.check(snapshot)).map((b) => b.id);
  const dueQuests = quests.filter((q) => !done.has(q.id) && q.measure(week) >= q.target).map((q) => q.id);

  const [badgeRows, questRows] = await Promise.all([
    dueBadges.length
      ? db
          .insert(userAchievements)
          .values(dueBadges.map((badgeId) => ({ userId: user.id, badgeId })))
          .onConflictDoNothing()
          .returning({ badgeId: userAchievements.badgeId, unlockedAt: userAchievements.unlockedAt })
      : [],
    dueQuests.length
      ? db
          .insert(questCompletions)
          .values(dueQuests.map((questId) => ({ userId: user.id, week: weekKey, questId })))
          .onConflictDoNothing()
          .returning({ questId: questCompletions.questId })
      : [],
  ]);
  for (const b of badgeRows) unlockedAt.set(b.badgeId, b.unlockedAt);
  for (const q of questRows) done.add(q.questId);

  const xp = xpFor({ ...snapshot, quests: snapshot.quests + questRows.length });
  const level = levelFor(xp);
  const before = levelFor(Math.max(0, xp - gainedXp - XP.quest * questRows.length));
  const newBadges = backfill ? [] : badgeRows.map((b) => getBadge(b.badgeId)!);
  const newQuests = backfill ? [] : questRows.map((q) => quests.find((x) => x.id === q.questId)!).map(({ id, name, emoji }) => ({ id, name, emoji }));
  await Promise.all([
    ...newBadges.map((b) => recordActivity(user.id, "badge", { data: { badgeId: b.id } })),
    ...newQuests.map((q) => recordActivity(user.id, "quest", { data: { questId: q.id } })),
  ]);

  return {
    result: { newBadges, newQuests, level, leveledUp: !backfill && level.level > before.level },
    snapshot,
    week,
    weekKey,
    xp,
    unlockedAt,
    done,
    quests,
  };
}

export type ProgressResult = Awaited<ReturnType<typeof checkProgress>>;

/**
 * Records newly earned badges and quests (posting a feed item for each) and reports them.
 * `gainedXp` is the XP the triggering action just added (e.g. session minutes), used to detect a level-up.
 */
export async function checkProgress(user: ProgressUser, gainedXp = 0) {
  return (await evaluate(user, gainedXp)).result;
}

/** checkProgress for API routes: a progression failure must never fail the action that triggered it. */
export function tryCheckProgress(user: ProgressUser, gainedXp = 0): Promise<ProgressResult | null> {
  return checkProgress(user, gainedXp).catch((e) => {
    console.error("checkProgress failed", e);
    return null;
  });
}

/** Everything the achievements page shows. Also records anything newly earned. */
export async function getProgress(user: ProgressUser) {
  const { snapshot, week, weekKey, xp, unlockedAt, done, quests, result } = await evaluate(user, 0);
  return {
    xp,
    level: result.level,
    weekKey,
    badges: BADGES.map((b) => ({
      ...getBadge(b.id)!,
      unlockedAt: unlockedAt.get(b.id) ?? null,
      progress: b.progress?.(snapshot) ?? null,
    })),
    quests: quests.map((q) => ({
      id: q.id,
      name: q.name,
      emoji: q.emoji,
      target: q.target,
      value: Math.min(q.measure(week), q.target),
      completed: done.has(q.id),
    })),
  };
}

/** Unlocked badges for a public profile, newest first. Read-only. */
export async function getUnlockedBadges(userId: string) {
  const rows = await db
    .select({ badgeId: userAchievements.badgeId, unlockedAt: userAchievements.unlockedAt })
    .from(userAchievements)
    .where(eq(userAchievements.userId, userId))
    .orderBy(sql`${userAchievements.unlockedAt} desc`);
  return rows.flatMap((r) => {
    const b = getBadge(r.badgeId);
    return b ? [{ ...b, unlockedAt: r.unlockedAt }] : [];
  });
}
