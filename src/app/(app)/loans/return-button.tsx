"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Undo2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/client";

export function ReturnButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-outline btn-sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await api(`/api/loans/${id}`, "PATCH", { returned: true });
          toast.success("Marked as returned");
          router.refresh();
        } catch (e) {
          toast.error((e as Error).message);
          setBusy(false);
        }
      }}
    >
      <Undo2 className="h-3.5 w-3.5" />
      Returned
    </button>
  );
}
