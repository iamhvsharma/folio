"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/client";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function RemindersForm({ days: d0, time: t0, email }: { days: number; time: string; email: string | null }) {
  const router = useRouter();
  const [days, setDays] = useState(d0);
  const [time, setTime] = useState(t0);
  const [busy, setBusy] = useState(false);

  if (!email) {
    return (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13.5px] text-muted-foreground">Reminders are sent by email, so they need an account.</p>
        <Link href="/sign-in" className="btn btn-secondary">
          Sign in
        </Link>
      </div>
    );
  }

  async function save() {
    setBusy(true);
    try {
      await api("/api/me", "PATCH", { reminderDays: days, reminderTime: time, reminderTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
      toast.success(days ? "Reminders saved" : "Reminders turned off");
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Reminder days">
        {DAYS.map((d, i) => {
          const bit = 1 << i;
          return (
            <button key={d} type="button" className="chip h-9 w-14 px-0" aria-pressed={(days & bit) !== 0} onClick={() => setDays((v) => v ^ bit)}>
              {d}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-[13.5px]">
          At
          <input type="time" className="input h-9 w-32" value={time} onChange={(e) => setTime(e.target.value)} required />
          <span className="text-muted-foreground">to {email}</span>
        </label>
        <button type="button" className="btn btn-primary" onClick={save} disabled={busy || (days === d0 && time === t0)}>
          Save reminders
        </button>
      </div>
    </div>
  );
}
