"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/client";

export function JoinButton({ token, isBook }: { token: string; isBook: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-primary btn-lg mt-6 w-full"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const { id } = await api<{ id: string }>("/api/challenges/join", "POST", { token });
          toast.success(isBook ? "Joined! The book is on your Reading shelf." : "Joined! Good luck.");
          router.push(`/challenges/${id}`);
          router.refresh();
        } catch (e) {
          toast.error((e as Error).message);
          setBusy(false);
        }
      }}
    >
      Join the challenge
    </button>
  );
}
