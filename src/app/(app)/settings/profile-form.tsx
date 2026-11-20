"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/client";

const noop = () => () => {};

export function ProfileForm(props: { handle: string | null; displayName: string | null; bio: string | null; isPublic: boolean; suggested: string }) {
  const router = useRouter();
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const [handle, setHandle] = useState(props.handle ?? (props.suggested.length >= 3 ? props.suggested : ""));
  const [displayName, setDisplayName] = useState(props.displayName ?? "");
  const [bio, setBio] = useState(props.bio ?? "");
  const [isPublic, setIsPublic] = useState(props.isPublic);
  const [busy, setBusy] = useState(false);
  const dirty = handle !== (props.handle ?? "") || displayName !== (props.displayName ?? "") || bio !== (props.bio ?? "") || isPublic !== props.isPublic;
  const url = props.handle ? `${origin}/u/${props.handle}` : null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/profile", "PATCH", { handle: handle.trim() || null, displayName, bio, isPublic });
      toast.success(isPublic ? "Profile saved and public" : "Profile saved");
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-4 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-[13px] text-muted-foreground">
          Handle
          <span className="mt-1.5 flex items-center rounded-md border border-input bg-card focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/40">
            <span className="pl-3 text-[13px] text-muted-foreground">/u/</span>
            <input
              className="h-9 w-full bg-transparent pr-3 text-sm text-foreground outline-none"
              value={handle}
              onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))}
              maxLength={24}
              minLength={3}
              placeholder="yourname"
              aria-label="Handle"
            />
          </span>
        </label>
        <label className="block text-[13px] text-muted-foreground">
          Display name
          <input className="input mt-1.5" maxLength={60} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="How you appear to others" />
        </label>
      </div>
      <label className="block text-[13px] text-muted-foreground">
        Bio <span className="tabular">({bio.length}/160)</span>
        <textarea className="input mt-1.5 h-20 resize-none py-2" maxLength={160} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Slow reader of big Russian novels." />
      </label>
      <label className="flex cursor-pointer items-center gap-2.5 text-[14px]">
        <input type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
        Make my profile public
      </label>
      {url && props.isPublic && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-accent px-3 py-2 text-[13px] text-accent-foreground">
          <span className="min-w-0 flex-1 truncate">{url}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard.writeText(url).then(() => toast.success("Link copied"))}>
            <Copy className="h-3.5 w-3.5" />
            Copy
          </button>
          <Link href={`/u/${props.handle}`} target="_blank" className="btn btn-ghost btn-sm">
            <ExternalLink className="h-3.5 w-3.5" />
            View
          </Link>
        </div>
      )}
      <div className="flex justify-end">
        <button type="submit" className="btn btn-primary" disabled={!dirty || busy}>
          Save profile
        </button>
      </div>
    </form>
  );
}
