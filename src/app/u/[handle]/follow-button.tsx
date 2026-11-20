"use client";

import Link from "next/link";
import { useState } from "react";
import { UserCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { track } from "@/lib/analytics";
import { api } from "@/lib/client";

type Counts = { followers: number; following: number };

export function FollowButton(props: { handle: string; counts: Counts; following: boolean; mode: "self" | "follow" | "signed-out" }) {
  const [following, setFollowing] = useState(props.following);
  const [counts, setCounts] = useState(props.counts);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    const next = !following;
    setBusy(true);
    setFollowing(next);
    setCounts((c) => ({ ...c, followers: c.followers + (next ? 1 : -1) }));
    try {
      const r = await api<{ counts: Counts }>("/api/follows", next ? "POST" : "DELETE", { handle: props.handle });
      setCounts(r.counts);
      if (next) track("follow");
    } catch (e) {
      setFollowing(!next);
      setCounts(props.counts);
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-4">
      <p className="text-[13.5px] text-muted-foreground tabular">
        <span className="font-medium text-foreground">{counts.followers}</span> follower{counts.followers === 1 ? "" : "s"} ·{" "}
        <span className="font-medium text-foreground">{counts.following}</span> following
      </p>
      {props.mode === "follow" && (
        <button type="button" className={`btn btn-sm ${following ? "btn-outline" : "btn-primary"}`} onClick={toggle} disabled={busy} aria-pressed={following}>
          {following ? <UserCheck className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
          {following ? "Following" : "Follow"}
        </button>
      )}
      {props.mode === "signed-out" && (
        <Link href="/sign-in" className="btn btn-outline btn-sm">
          <UserPlus className="h-3.5 w-3.5" />
          Sign in to follow
        </Link>
      )}
    </div>
  );
}
