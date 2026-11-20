"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Copy, LogOut, Share2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Sheet } from "@/components/ui";
import { api } from "@/lib/client";

const noop = () => () => {};

export function InviteLink({ token }: { token: string }) {
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const url = `${origin}/challenges/join/${token}`;
  const canShare = useSyncExternalStore(noop, () => typeof navigator.share === "function", () => false);
  return (
    <section className="card mt-4 p-5 md:p-6">
      <h2 className="font-serif text-[21px] tracking-tight">Invite friends</h2>
      <p className="mt-1 text-[13.5px] text-muted-foreground">Anyone with this link can join and appear on the leaderboard.</p>
      <div className="mt-4 flex gap-2">
        <input className="input h-10 text-[13px]" readOnly value={url} aria-label="Invite link" onFocus={(e) => e.target.select()} />
        <button type="button" className="btn btn-outline h-10 shrink-0" onClick={() => navigator.clipboard.writeText(url).then(() => toast.success("Invite link copied"))}>
          <Copy className="h-4 w-4" />
          Copy
        </button>
        {canShare && (
          <button type="button" className="btn btn-primary h-10 shrink-0" onClick={() => navigator.share({ title: "Join my reading challenge on Folio", url }).catch(() => {})}>
            <Share2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </section>
  );
}

export function ChallengeActions({ id, isOwner }: { id: string; isOwner: boolean }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  async function act() {
    setBusy(true);
    try {
      if (isOwner) await api(`/api/challenges/${id}`, "DELETE");
      else await api(`/api/challenges/${id}/leave`, "POST");
      toast.success(isOwner ? "Challenge deleted" : "You left the challenge");
      router.push("/challenges");
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn btn-ghost btn-sm text-muted-foreground" onClick={() => setConfirm(true)}>
        {isOwner ? <Trash2 className="h-3.5 w-3.5" /> : <LogOut className="h-3.5 w-3.5" />}
        {isOwner ? "Delete" : "Leave"}
      </button>
      <Sheet open={confirm} onClose={() => setConfirm(false)} labelledBy="challenge-confirm-title">
        <h3 id="challenge-confirm-title" className="font-serif text-[22px] tracking-tight">
          {isOwner ? "Delete this challenge?" : "Leave this challenge?"}
        </h3>
        <p className="mt-2 text-[14px] text-muted-foreground">
          {isOwner ? "It's removed for everyone. Reading sessions stay in each library." : "You'll drop off the leaderboard. You can rejoin with the invite link."}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setConfirm(false)}>
            Cancel
          </button>
          <button type="button" className="btn bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={act} disabled={busy}>
            {isOwner ? "Delete" : "Leave"}
          </button>
        </div>
      </Sheet>
    </>
  );
}
