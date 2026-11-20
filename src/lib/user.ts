import { cookies, headers } from "next/headers";
import { cache } from "react";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { auth } from "./auth";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class UnauthorizedError extends Error {}

function validTimeZone(tz: string | undefined): string {
  if (!tz) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return "UTC";
  }
}

/**
 * The current reader, cached per request.
 * Signed in → the account's reader (created on first use; this browser's anonymous library is merged in).
 * Signed out → the anonymous reader for the folio_uid cookie.
 */
export const getUser = cache(async () => {
  const [jar, hdrs] = await Promise.all([cookies(), headers()]);
  const timeZone = validTimeZone(jar.get("folio_tz")?.value);
  const anonId = jar.get("folio_uid")?.value;
  const session = await auth.api.getSession({ headers: hdrs });

  if (session) {
    await db.insert(schema.users).values({ id: crypto.randomUUID(), authUserId: session.user.id }).onConflictDoNothing();
    const [reader] = await db.select().from(schema.users).where(eq(schema.users.authUserId, session.user.id));
    if (anonId && UUID.test(anonId) && anonId !== reader.id) await mergeAnonymous(anonId, reader.id);
    return {
      ...reader,
      timeZone,
      account: { id: session.user.id, email: session.user.email, name: session.user.name, image: session.user.image ?? null },
    };
  }

  if (!anonId || !UUID.test(anonId)) throw new UnauthorizedError("Missing reader cookie");
  const [reader] = await db
    .insert(schema.users)
    .values({ id: anonId })
    .onConflictDoUpdate({ target: schema.users.id, set: { id: sql`excluded.id` } })
    .returning();
  // An id that belongs to an account must never be readable without its session.
  if (reader.authUserId) throw new UnauthorizedError("Signed out");
  return { ...reader, timeZone, account: null };
});

export type Reader = Awaited<ReturnType<typeof getUser>>;

/** Moves everything from an anonymous reader into an account reader, then deletes the anonymous row. Idempotent. */
export async function mergeAnonymous(anonId: string, accountId: string) {
  await db.transaction(async (tx) => {
    const [anon] = await tx
      .select()
      .from(schema.users)
      .where(and(eq(schema.users.id, anonId), isNull(schema.users.authUserId)))
      .for("update");
    if (!anon) return;

    // A brand-new account adopts the goals the reader already set as a guest.
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(schema.userBooks).where(eq(schema.userBooks.userId, accountId));
    if (n === 0) {
      await tx
        .update(schema.users)
        .set({ yearlyBookGoal: anon.yearlyBookGoal, dailyMinutesGoal: anon.dailyMinutesGoal, restDays: anon.restDays })
        .where(eq(schema.users.id, accountId));
    }
    // Keep the onboarded flag and any banked freezes (capped at 2) when the guest joins an account.
    await tx
      .update(schema.users)
      .set({
        onboardedAt: sql`coalesce(${schema.users.onboardedAt}, ${anon.onboardedAt})`,
        streakFreezes: sql`least(${schema.users.streakFreezes} + ${anon.streakFreezes}, 2)`,
      })
      .where(eq(schema.users.id, accountId));

    // Same book on both sides: fold the anonymous copy into the account's copy.
    await tx.execute(sql`
      with pairs as (
        select a.id as anon_ub, b.id as acc_ub, a.current_page, a.status, a.rating, a.started_at, a.finished_at
        from user_books a join user_books b on b.book_id = a.book_id and b.user_id = ${accountId}
        where a.user_id = ${anonId}
      ),
      s as (update reading_sessions r set user_book_id = p.acc_ub from pairs p where r.user_book_id = p.anon_ub),
      n as (update notes x set user_book_id = p.acc_ub from pairs p where x.user_book_id = p.anon_ub),
      l as (update loans x set user_book_id = p.acc_ub from pairs p where x.user_book_id = p.anon_ub),
      c as (
        insert into collection_books (collection_id, user_book_id)
        select cb.collection_id, p.acc_ub from collection_books cb join pairs p on cb.user_book_id = p.anon_ub
        on conflict do nothing
      ),
      u as (
        update user_books b set
          current_page = greatest(b.current_page, p.current_page),
          status = case when 'finished' in (b.status::text, p.status::text) then 'finished'::shelf
                        when 'reading' in (b.status::text, p.status::text) then 'reading'::shelf else b.status end,
          rating = coalesce(b.rating, p.rating),
          started_at = least(b.started_at, p.started_at),
          finished_at = coalesce(b.finished_at, p.finished_at),
          updated_at = now()
        from pairs p where b.id = p.acc_ub
      )
      delete from user_books where id in (select anon_ub from pairs)
    `);
    await tx.update(schema.userBooks).set({ userId: accountId }).where(eq(schema.userBooks.userId, anonId));
    await tx.update(schema.readingSessions).set({ userId: accountId }).where(eq(schema.readingSessions.userId, anonId));
    await tx.update(schema.collections).set({ userId: accountId }).where(eq(schema.collections.userId, anonId));
    await tx.update(schema.loans).set({ userId: accountId }).where(eq(schema.loans.userId, anonId));
    await tx.update(schema.books).set({ createdBy: accountId }).where(eq(schema.books.createdBy, anonId));
    await tx.update(schema.challenges).set({ ownerId: accountId }).where(eq(schema.challenges.ownerId, anonId));
    await tx.execute(sql`insert into challenge_members (challenge_id, user_id, joined_at)
      select challenge_id, ${accountId}, joined_at from challenge_members where user_id = ${anonId} on conflict do nothing`);
    await tx.execute(sql`insert into streak_freeze_days (user_id, day)
      select ${accountId}, day from streak_freeze_days where user_id = ${anonId} on conflict do nothing`);
    await tx.update(schema.pushSubscriptions).set({ userId: accountId }).where(eq(schema.pushSubscriptions.userId, anonId));
    await tx.execute(sql`insert into user_achievements (user_id, badge_id, unlocked_at)
      select ${accountId}, badge_id, unlocked_at from user_achievements where user_id = ${anonId} on conflict do nothing`);
    await tx.execute(sql`insert into quest_completions (user_id, week, quest_id, completed_at)
      select ${accountId}, week, quest_id, completed_at from quest_completions where user_id = ${anonId} on conflict do nothing`);
    await tx.update(schema.activities).set({ userId: accountId }).where(eq(schema.activities.userId, anonId));
    await tx.delete(schema.users).where(eq(schema.users.id, anonId));
  });
}
