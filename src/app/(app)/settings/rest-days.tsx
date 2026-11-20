"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Moon } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/client";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function RestDaysForm({ restDays }: { restDays: number }) {
  const router = useRouter();
  const [mask, setMask] = useState(restDays);
  const [busy, setBusy] = useState(false);
  const count = DAYS.filter((_, i) => mask & (1 << i)).length;

  async function save() {
    setBusy(true);
    try {
      await api("/api/me", "PATCH", { restDays: mask });
      toast.success(count ? `Rest days saved: ${count} a week` : "Rest days turned off");
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 space-y-4">
      <div>
        <p className="label mb-2 flex items-center gap-1.5">
          <Moon className="h-3 w-3" />
          Rest days
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Rest days">
          {DAYS.map((d, i) => {
            const bit = 1 << i;
            const on = (mask & bit) !== 0;
            return (
              <button
                key={d}
                type="button"
                className="chip h-9 w-14 px-0"
                aria-pressed={on}
                disabled={!on && count >= 6}
                onClick={() => setMask((v) => v ^ bit)}
              >
                {d}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-muted-foreground">
          {count ? `Skipping ${count} day${count === 1 ? "" : "s"} a week won't touch your streak.` : "No rest days: every day counts."}
        </p>
        <button type="button" className="btn btn-primary" onClick={save} disabled={busy || mask === restDays}>
          Save rest days
        </button>
      </div>
    </div>
  );
}
