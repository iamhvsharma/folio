import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Bell, Crown, Eye, Trophy, Users } from "lucide-react";
import { followCounts, getFeed, getLeague, getNotifications, myInviteCode, type League, type LeagueMember, type LeagueScope, type Notification } from "@/lib/friends";
import { leagueCut } from "@/lib/friends-math";
import { formatMinutes } from "@/lib/stats";
import { getUser } from "@/lib/user";
import { Feed, FindReader, FollowChip, InviteCard, LeagueTabs, NudgeButton } from "./friends-client";

export const metadata: Metadata = { title: "Friends" };

export default function FriendsPage() {
  return (
    <div className="rise max-w-3xl">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
        <Friends />
      </Suspense>
    </div>
  );
}

function Header() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="font-serif text-[30px] tracking-tight md:text-[36px]">Friends</h1>
        <p className="mt-1 text-muted-foreground">Follow readers, cheer them on and race the week.</p>
      </div>
      <Link href="/challenges" className="btn btn-outline btn-sm">
        <Trophy className="h-3.5 w-3.5" />
        Challenges
      </Link>
    </div>
  );
}

function Empty({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="mt-8 grid place-items-center rounded-xl border border-dashed border-input px-6 py-14 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">{icon}</span>
      <h3 className="mt-4 font-serif text-[22px] tracking-tight">{title}</h3>
      {children}
    </div>
  );
}

async function Friends() {
  const user = await getUser();
  if (!user.account) {
    return (
      <>
        <Header />
        <Empty icon={<Users className="h-6 w-6" />} title="Reading is better with friends">
          <p className="mt-2 max-w-sm text-muted-foreground">Sign in to follow readers, see what they finish, and join a weekly league.</p>
          <Link href="/sign-in?next=/friends" className="btn btn-primary mt-5">
            Sign in
          </Link>
        </Empty>
        <section className="card mt-6 p-5 md:p-6">
          <h2 className="font-serif text-[21px] tracking-tight">This week&apos;s league</h2>
          <LeagueBody league={await getLeague(user, "everyone")} scope="everyone" guest />
        </section>
      </>
    );
  }

  const [friends, everyone, notes, feed, counts, code] = await Promise.all([
    getLeague(user, "friends"),
    getLeague(user, "everyone"),
    getNotifications(user.id),
    getFeed(user.id),
    followCounts(user.id),
    myInviteCode(user),
  ]);
  const lonely = counts.following === 0;
  const suggestions = feed.items.some((i) => !i.isMine) ? [] : everyone.members.filter((m) => !m.isMe && !m.following && m.handle).slice(0, 5);

  return (
    <>
      <Header />

      {!user.isPublic && (
        <div className="card mt-6 flex flex-wrap items-center gap-3 p-4">
          <Eye className="h-4 w-4 shrink-0 text-primary" />
          <p className="min-w-0 flex-1 text-[13.5px]">
            Your profile is private, so nobody can follow you or see your activity. You can still follow others.
          </p>
          <Link href="/settings#profile" className="btn btn-outline btn-sm">
            Make it public
          </Link>
        </div>
      )}

      {lonely && <InviteCard code={code} prominent isPublic={user.isPublic} />}

      <LeagueTabs
        initial={lonely ? "everyone" : "friends"}
        friends={<LeagueBody league={friends} scope="friends" />}
        everyone={<LeagueBody league={everyone} scope="everyone" />}
      />

      {notes.length > 0 && <Notifications items={notes} />}

      <FindReader />

      {!lonely && <InviteCard code={code} prominent={false} isPublic={user.isPublic} />}

      <section className="mt-8">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-serif text-[22px] tracking-tight">Activity</h2>
          <p className="text-[12.5px] text-muted-foreground tabular">
            {counts.following} following · {counts.followers} follower{counts.followers === 1 ? "" : "s"}
          </p>
        </div>
        {lonely && (
          <p className="mt-2 text-[13.5px] text-muted-foreground">
            You&apos;re not following anyone yet. Invite a friend with your link, follow someone from the Everyone league, or look up an @handle above.
          </p>
        )}
        {suggestions.length > 0 && <ReadersToFollow members={suggestions} />}
        <Feed initial={feed.items} next={feed.next} />
      </section>
    </>
  );
}

function LeagueBody({ league, scope, guest = false }: { league: League; scope: LeagueScope; guest?: boolean }) {
  const { members, me, total, lastWeek } = league;
  const { top, me: below } = leagueCut(members, scope === "friends" ? 5 : 10);
  const max = Math.max(...members.map((m) => m.value), 1);
  const empty = scope === "friends" ? total <= 1 : total === 0;
  return (
    <>
      <p className="mt-1 text-[13px] text-muted-foreground tabular">
        {me ? `You're #${me.rank} of ${total} · ${formatMinutes(me.value)}` : scope === "everyone" ? `Public readers ranked by minutes read, Monday to Sunday` : ""}
      </p>
      {empty ? (
        <p className="mt-3 text-[13.5px] text-muted-foreground">
          {scope === "friends"
            ? "Follow a few readers and you'll be ranked against them by minutes read, Monday to Sunday."
            : "No public reader has logged time this week yet. Read a little and take the top spot."}
        </p>
      ) : (
        <ol className="mt-4 space-y-3.5">
          {top.map((m) => (
            <LeagueRow key={m.userId} m={m} max={max} scope={scope} guest={guest} />
          ))}
          {below && (
            <>
              <li aria-hidden className="text-center text-muted-foreground">⋯</li>
              <LeagueRow m={below} max={max} scope={scope} />
            </>
          )}
        </ol>
      )}
      {scope === "everyone" && !me && !guest && (
        <p className="mt-4 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
          Go public to join the leaderboard.
          <Link href="/settings#profile" className="btn btn-outline btn-sm">
            Make my profile public
          </Link>
        </p>
      )}
      <p className="mt-5 flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
        <Crown className="h-3.5 w-3.5 text-primary" />
        {lastWeek ? `Last week's champion: ${lastWeek.isMe ? "you" : lastWeek.name} with ${formatMinutes(lastWeek.minutes)}` : "No champion last week. This one's up for grabs."}
      </p>
    </>
  );
}

function LeagueRow({ m, max, scope, guest = false }: { m: LeagueMember; max: number; scope: LeagueScope; guest?: boolean }) {
  const lead = m.rank === 1 && m.value > 0;
  return (
    <li className="flex items-center gap-3">
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold tabular ${lead ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
        {lead ? <Crown className="h-4 w-4" /> : m.rank}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[14px] font-medium">
            {m.handle && !m.isMe ? (
              <Link href={`/u/${m.handle}`} className="hover:underline">
                {m.name}
              </Link>
            ) : (
              m.name
            )}
            {m.isMe && <span className="ml-1.5 text-muted-foreground">(you)</span>}
          </span>
          <span className="shrink-0 text-[13px] text-muted-foreground tabular">{formatMinutes(m.value)}</span>
        </div>
        <div className="bar mt-1.5">
          <span style={{ width: `${(m.value / max) * 100}%` }} />
        </div>
      </div>
      {scope === "friends"
        ? !m.isMe && !m.readToday && <NudgeButton userId={m.userId} name={m.name} sent={m.nudgedToday} />
        : !m.isMe && !guest && m.handle && <FollowChip handle={m.handle} name={m.name} following={m.following} />}
    </li>
  );
}

function ReadersToFollow({ members }: { members: LeagueMember[] }) {
  return (
    <div className="card mt-4 p-4">
      <p className="label">Readers to follow</p>
      <ul className="mt-3 space-y-3">
        {members.map((m) => (
          <li key={m.userId} className="flex items-center gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent font-serif text-[15px] uppercase text-accent-foreground">{m.name.replace(/^@/, "").slice(0, 1)}</span>
            <div className="min-w-0 flex-1">
              <Link href={`/u/${m.handle}`} className="block truncate text-[14px] font-medium hover:underline">
                {m.name}
              </Link>
              <p className="text-[12.5px] text-muted-foreground tabular">
                @{m.handle} · {formatMinutes(m.value)} this week
              </p>
            </div>
            <FollowChip handle={m.handle!} name={m.name} following={false} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Notifications({ items }: { items: Notification[] }) {
  return (
    <section className="mt-6">
      <p className="label mb-2 flex items-center gap-1.5">
        <Bell className="h-3.5 w-3.5" />
        Recent
      </p>
      <ul className="scroll-x flex gap-2 pb-1">
        {items.map((n, i) => (
          <li key={i} className="shrink-0 rounded-full border border-border bg-card px-3.5 py-1.5 text-[13px]">
            <span className="font-medium">{n.handle ? <Link href={`/u/${n.handle}`}>{n.name}</Link> : n.name}</span>{" "}
            {n.kind === "follow" ? "followed you" : n.kind === "nudge" ? "nudged you" : `reacted ${n.emoji}${n.title ? ` to ${n.title}` : ""}`}
            <span className="ml-1.5 text-muted-foreground">{n.ago}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
