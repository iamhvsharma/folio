"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Sheet } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export function AccountSection({ account }: { account: { email: string; name: string } | null }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!account) {
    return (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13.5px] text-muted-foreground">You&apos;re reading as a guest. Your library lives in this browser only.</p>
        <Link href="/sign-in" className="btn btn-primary">
          Sign in to sync
        </Link>
      </div>
    );
  }

  async function signOut() {
    setBusy(true);
    await authClient.signOut();
    toast.success("Signed out");
    router.push("/");
    router.refresh();
  }

  async function deleteAccount() {
    setBusy(true);
    const { error } = await authClient.deleteUser();
    if (error) {
      toast.error(error.message ?? "Couldn't delete the account");
      setBusy(false);
      return;
    }
    toast.success("Your account and library were deleted");
    router.push("/");
    router.refresh();
  }

  return (
    <>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{account.email}</p>
          <p className="text-[13px] text-muted-foreground">Your library is saved to this account and syncs across devices.</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={signOut} disabled={busy}>
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
      <div className="mt-5 border-t border-border pt-4">
        <button type="button" className="btn btn-danger btn-sm -ml-3" onClick={() => setConfirm(true)}>
          <Trash2 className="h-3.5 w-3.5" />
          Delete account
        </button>
      </div>
      <Sheet open={confirm} onClose={() => setConfirm(false)} labelledBy="delete-title">
        <h3 id="delete-title" className="font-serif text-[22px] leading-tight tracking-tight">
          Delete your account?
        </h3>
        <p className="mt-2 text-[14px] text-muted-foreground">
          This permanently deletes your account and everything in it: books, sessions, notes, collections and loans. It can&apos;t be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setConfirm(false)}>
            Keep it
          </button>
          <button type="button" className="btn bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={deleteAccount} disabled={busy}>
            Delete everything
          </button>
        </div>
      </Sheet>
    </>
  );
}
