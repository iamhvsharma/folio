"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { ChevronLeft, Copy, Link2, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Menu, Sheet } from "@/components/ui";
import { api } from "@/lib/client";

const noop = () => () => {};

export function CollectionHeader({ id, name, count, shareToken }: { id: string; name: string; count: number; shareToken: string | null }) {
  const router = useRouter();
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const shareUrl = shareToken ? `${origin}/s/c/${shareToken}` : null;

  const call = async (path: string, method: string, data?: unknown, ok?: string) => {
    try {
      await api(path, method, data);
      if (ok) toast.success(ok);
      router.refresh();
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    }
  };

  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
      <Link href="/library" className="btn btn-ghost btn-sm -ml-3 text-muted-foreground">
        <ChevronLeft className="h-4 w-4" />
        All books
      </Link>
      <h2 className="font-serif text-[22px] tracking-tight">{name}</h2>
      <span className="text-[13px] text-muted-foreground tabular">
        {count} book{count === 1 ? "" : "s"}
      </span>
      {shareUrl && (
        <button
          type="button"
          className="badge badge-finished"
          onClick={() => navigator.clipboard.writeText(shareUrl).then(() => toast.success("Share link copied"))}
        >
          <Copy className="h-3 w-3" />
          Copy share link
        </button>
      )}
      <Menu label="Collection options" buttonClassName="btn btn-ghost btn-icon h-8 w-8" align="left" button={<MoreHorizontal className="h-4 w-4" />}>
        {(close) => (
          <>
            <button type="button" role="menuitem" className="menu-item" onClick={() => (close(), setRenaming(name))}>
              <Pencil className="h-3.5 w-3.5" />
              Rename
            </button>
            <button
              type="button"
              role="menuitem"
              className="menu-item"
              onClick={() => (close(), call(`/api/collections/${id}`, "PATCH", { shared: !shareToken }, shareToken ? "Share link turned off" : "Share link created"))}
            >
              <Link2 className="h-3.5 w-3.5" />
              {shareToken ? "Turn off share link" : "Create share link"}
            </button>
            <div className="my-1 h-px bg-border" />
            <button type="button" role="menuitem" className="menu-item text-destructive" onClick={() => (close(), setDeleting(true))}>
              <Trash2 className="h-3.5 w-3.5" />
              Delete collection
            </button>
          </>
        )}
      </Menu>

      <Sheet open={renaming !== null} onClose={() => setRenaming(null)} labelledBy="rename-title">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await call(`/api/collections/${id}`, "PATCH", { name: renaming }, "Renamed")) setRenaming(null);
          }}
        >
          <h3 id="rename-title" className="font-serif text-[22px] tracking-tight">
            Rename collection
          </h3>
          <input className="input mt-4 h-10" required maxLength={60} autoFocus value={renaming ?? ""} onChange={(e) => setRenaming(e.target.value)} />
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setRenaming(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save
            </button>
          </div>
        </form>
      </Sheet>
      <Sheet open={deleting} onClose={() => setDeleting(false)} labelledBy="delete-collection-title">
        <h3 id="delete-collection-title" className="font-serif text-[22px] tracking-tight">
          Delete “{name}”?
        </h3>
        <p className="mt-2 text-[14px] text-muted-foreground">The books stay in your library. Only the collection goes.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setDeleting(false)}>
            Keep it
          </button>
          <button
            type="button"
            className="btn bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={async () => {
              if (await call(`/api/collections/${id}`, "DELETE", undefined, "Collection deleted")) {
                setDeleting(false);
                router.push("/library");
              }
            }}
          >
            Delete
          </button>
        </div>
      </Sheet>
    </div>
  );
}
