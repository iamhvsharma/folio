"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { track } from "@/lib/analytics";
import { api } from "@/lib/client";

export function AcceptInvite({ code, name, needsProfile, suggested }: { code: string; name: string; needsProfile: boolean; suggested: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [accepted, setAccepted] = useState(false);
  if (accepted) return <GoPublic name={name} suggested={suggested} />;
  return (
    <button
      type="button"
      className="btn btn-primary btn-lg mt-6 w-full"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await api("/api/invites/accept", "POST", { code });
          track("invite_accepted");
          toast.success(`You and ${name} now follow each other`);
          if (needsProfile) setAccepted(true);
          else {
            router.push("/friends");
            router.refresh();
          }
        } catch (e) {
          toast.error((e as Error).message);
          setBusy(false);
        }
      }}
    >
      <UserPlus className="h-4 w-4" />
      Accept and follow {name}
    </button>
  );
}

/** Asks a private (or handle-less) invitee to go public so the inviter can see them. */
export function GoPublic({ name, suggested }: { name: string; suggested: string }) {
  const router = useRouter();
  const [handle, setHandle] = useState(suggested.length >= 3 ? suggested : "");
  const [busy, setBusy] = useState(false);
  const done = () => {
    router.push("/friends");
    router.refresh();
  };
  return (
    <form
      className="mt-6 rounded-lg bg-accent p-4 text-left text-accent-foreground"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await api("/api/profile", "PATCH", { handle: handle.trim(), isPublic: true });
          toast.success("You're public. Happy reading!");
          done();
        } catch (err) {
          toast.error((err as Error).message);
          setBusy(false);
        }
      }}
    >
      <p className="font-medium">Let {name} see your reading</p>
      <p className="mt-1 text-[13px] opacity-90">Your profile is private, so {name} can&apos;t see your activity or race you in the league. Pick a handle and go public. Notes always stay private.</p>
      <span className="mt-3 flex items-center rounded-md border border-input bg-card focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/40">
        <span className="pl-3 text-[13px] text-muted-foreground">/u/</span>
        <input
          className="h-10 w-full bg-transparent pr-3 text-sm text-foreground outline-none"
          value={handle}
          onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))}
          maxLength={24}
          minLength={3}
          required
          placeholder="yourname"
          aria-label="Handle"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
      </span>
      <div className="mt-3 flex gap-2">
        <button type="submit" className="btn btn-primary flex-1" disabled={busy}>
          Go public
        </button>
        <button type="button" className="btn btn-ghost" onClick={done}>
          Not now
        </button>
      </div>
    </form>
  );
}
