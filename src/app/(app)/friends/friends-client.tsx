"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { AtSign, BellRing, Check, Copy, LoaderCircle, Share2, UserCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Cover } from "@/components/cover";
import { Stars } from "@/components/ui";
import { track } from "@/lib/analytics";
import { api } from "@/lib/client";
import { applyReaction, inviteText, REACTIONS } from "@/lib/friends-math";
import type { FeedItem, LeagueScope } from "@/lib/friends";

const noop = () => () => {};

export function InviteCard({ code, prominent, isPublic }: { code: string; prominent: boolean; isPublic: boolean }) {
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const canShare = useSyncExternalStore(noop, () => typeof navigator.share === "function", () => false);
  const url = `${origin}/invite/${code}`;
  return (
    <section id="invite" className={`card mt-6 scroll-mt-6 ${prominent ? "border-primary/40 p-5 md:p-6" : "p-4"}`}>
      <h2 className={`font-serif tracking-tight ${prominent ? "text-[21px]" : "text-[17px]"}`}>Invite a friend</h2>
      <p className="mt-1 text-[13.5px] text-muted-foreground">
        {prominent ? "Reading sticks when someone's reading with you. Anyone who joins with your link follows you, and you follow them back." : "Friends who join with your link follow you, and you follow them back."}
        {!isPublic && (
          <>
            {" "}Your profile is private, so friends can only see your activity once you{" "}
            <Link href="/settings#profile" className="underline underline-offset-2">
              go public
            </Link>
            .
          </>
        )}
      </p>
      <div className="mt-3 flex gap-2">
        <input className="input h-10 text-[13px]" readOnly value={url} aria-label="Your invite link" onFocus={(e) => e.target.select()} />
        <button type="button" className="btn btn-outline h-10 shrink-0" onClick={() => { track("invite_shared", { via: "copy" }); navigator.clipboard.writeText(url).then(() => toast.success("Invite link copied")); }}>
          <Copy className="h-4 w-4" />
          <span className="max-sm:hidden">Copy</span>
        </button>
        {canShare && (
          <button type="button" className="btn btn-primary h-10 shrink-0" aria-label="Share invite link" onClick={() => { track("invite_shared", { via: "share" }); navigator.share({ title: "Join me on Folio", text: inviteText(url) }).catch(() => {}); }}>
            <Share2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </section>
  );
}

export function FollowChip({ handle, name, following: initial }: { handle: string; name: string; following: boolean }) {
  const [following, setFollowing] = useState(initial);
  const [busy, setBusy] = useState(false);
  async function toggle() {
    const next = !following;
    setBusy(true);
    setFollowing(next);
    try {
      await api("/api/follows", next ? "POST" : "DELETE", { handle });
      if (next) track("follow");
    } catch (e) {
      setFollowing(!next);
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <button
      type="button"
      className={`btn btn-sm shrink-0 px-2.5 ${following ? "btn-outline" : "btn-primary"}`}
      onClick={toggle}
      disabled={busy}
      aria-pressed={following}
      aria-label={following ? `Unfollow ${name}` : `Follow ${name}`}
    >
      {following ? <UserCheck className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
      <span className="max-sm:hidden">{following ? "Following" : "Follow"}</span>
    </button>
  );
}

export function LeagueTabs({ initial, friends, everyone }: { initial: LeagueScope; friends: React.ReactNode; everyone: React.ReactNode }) {
  const [scope, setScope] = useState(initial);
  return (
    <section className="card mt-6 p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-[21px] tracking-tight">This week&apos;s league</h2>
        <div className="tabs" role="tablist" aria-label="League">
          {(["friends", "everyone"] as const).map((s) => (
            <button key={s} type="button" role="tab" aria-selected={scope === s} className="tab" onClick={() => setScope(s)}>
              {s === "friends" ? "Friends" : "Everyone"}
            </button>
          ))}
        </div>
      </div>
      {scope === "friends" ? friends : everyone}
    </section>
  );
}

export function NudgeButton({ userId, name, sent: initial }: { userId: string; name: string; sent: boolean }) {
  const [sent, setSent] = useState(initial);
  const [busy, setBusy] = useState(false);
  async function nudge() {
    setBusy(true);
    try {
      await api("/api/nudges", "POST", { userId });
      track("nudge_sent");
      setSent(true);
      toast.success(`Nudged ${name}`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <button type="button" className="btn btn-outline btn-sm shrink-0 px-2.5" onClick={nudge} disabled={sent || busy} aria-label={sent ? `Nudged ${name}` : `Nudge ${name}`}>
      {sent ? <Check className="h-3.5 w-3.5" /> : <BellRing className="h-3.5 w-3.5" />}
      <span className="max-sm:hidden">{sent ? "Nudged" : "Nudge"}</span>
    </button>
  );
}

export function FindReader() {
  const router = useRouter();
  const [handle, setHandle] = useState("");
  return (
    <form
      className="card mt-6 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const h = handle.trim().replace(/^@/, "").toLowerCase();
        if (!/^[a-z0-9_-]{3,24}$/.test(h)) return toast.error("Handles are 3–24 characters: letters, numbers, - or _");
        router.push(`/u/${h}`);
      }}
    >
      <label htmlFor="find-reader" className="label">
        Find a reader by @handle
      </label>
      <div className="mt-2 flex gap-2">
        <div className="relative min-w-0 flex-1">
          <AtSign className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            id="find-reader"
            className="input h-10 pl-8"
            placeholder="handle"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary h-10 shrink-0">
          Find
        </button>
      </div>
    </form>
  );
}

export function Feed({ initial, next: initialNext }: { initial: FeedItem[]; next: string | null }) {
  const [items, setItems] = useState(initial);
  const [next, setNext] = useState(initialNext);
  const [loading, setLoading] = useState(false);

  async function more() {
    if (!next) return;
    setLoading(true);
    try {
      const r = await api<{ items: FeedItem[]; next: string | null }>(`/api/feed?cursor=${encodeURIComponent(next)}`);
      setItems((cur) => [...cur, ...r.items.filter((i) => !cur.some((c) => c.id === i.id))]);
      setNext(r.next);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function react(item: FeedItem, emoji: string) {
    const nextEmoji = item.myReaction === emoji ? null : emoji;
    const set = (to: string | null) =>
      setItems((cur) =>
        cur.map((i) => {
          if (i.id !== item.id) return i;
          const r = applyReaction(i.reactions, i.myReaction, to);
          return { ...i, reactions: r.counts, myReaction: r.mine };
        }),
      );
    set(nextEmoji);
    try {
      if (nextEmoji) await api(`/api/activities/${item.id}/reaction`, "PUT", { emoji: nextEmoji });
      else await api(`/api/activities/${item.id}/reaction`, "DELETE");
    } catch (e) {
      set(item.myReaction);
      toast.error((e as Error).message);
    }
  }

  if (!items.length) {
    return <p className="mt-4 rounded-xl border border-dashed border-input px-5 py-10 text-center text-[13.5px] text-muted-foreground">Nothing here yet. Start or finish a book, or keep a streak going, and it shows up here.</p>;
  }

  return (
    <>
      <ul className="mt-4 space-y-3">
        {items.map((i) => (
          <li key={i.id} className="card flex gap-4 p-4">
            {i.book && <Cover title={i.book.title} authors={i.book.authors} coverUrl={i.book.coverUrl} className="w-12 shrink-0 self-start" />}
            <div className="min-w-0 flex-1">
              <p className="text-[14px] leading-snug">
                <span className="font-medium">
                  {i.isMine ? "You" : i.author.handle ? (
                    <Link href={`/u/${i.author.handle}`} className="hover:underline">
                      {i.author.name}
                    </Link>
                  ) : (
                    i.author.name
                  )}
                </span>{" "}
                {i.text}
                {i.book && <span className="font-serif italic"> {i.book.title}</span>}
              </p>
              {i.book && <p className="truncate text-[12.5px] text-muted-foreground">{i.book.authors}</p>}
              {i.rating && (
                <div className="mt-1.5">
                  <Stars value={i.rating} size="h-3.5 w-3.5" />
                </div>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {REACTIONS.map((e) => {
                  const n = i.reactions[e] ?? 0;
                  const mine = i.myReaction === e;
                  return (
                    <button
                      key={e}
                      type="button"
                      aria-pressed={mine}
                      aria-label={`React ${e}${n ? `, ${n}` : ""}`}
                      onClick={() => react(i, e)}
                      className={`inline-flex h-7 items-center gap-1 rounded-full border px-2 text-[13px] tabular transition-colors ${mine ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-secondary"}`}
                    >
                      <span>{e}</span>
                      {n > 0 && <span className="text-[12px]">{n}</span>}
                    </button>
                  );
                })}
                <span className="ml-auto text-[12px] text-muted-foreground">{i.ago}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {next && (
        <div className="mt-4 flex justify-center">
          <button type="button" className="btn btn-outline btn-sm" onClick={more} disabled={loading}>
            {loading && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
            Load more
          </button>
        </div>
      )}
    </>
  );
}
