"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/client";

export function GoalsForm({ yearly: y0, daily: d0 }: { yearly: number; daily: number }) {
  const router = useRouter();
  const [yearly, setYearly] = useState(y0);
  const [daily, setDaily] = useState(d0);
  const [busy, setBusy] = useState(false);
  const dirty = yearly !== y0 || daily !== d0;

  async function save() {
    setBusy(true);
    try {
      await api("/api/me", "PATCH", { yearlyBookGoal: yearly, dailyMinutesGoal: daily });
      toast.success("Goals updated");
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 space-y-7">
      <div>
        <p className="label">Books this year</p>
        <div className="mt-3 flex items-center gap-3">
          <button type="button" className="btn btn-outline btn-icon rounded-full" aria-label="One fewer book" onClick={() => setYearly((v) => Math.max(1, v - 1))}>
            <Minus className="h-4 w-4" />
          </button>
          <output className="w-16 text-center font-serif text-[40px] leading-none tabular" aria-live="polite">
            {yearly}
          </output>
          <button type="button" className="btn btn-outline btn-icon rounded-full" aria-label="One more book" onClick={() => setYearly((v) => Math.min(365, v + 1))}>
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {[12, 24, 36, 52].map((v) => (
            <button key={v} type="button" className="chip h-8 px-3 text-[13px]" aria-pressed={yearly === v} onClick={() => setYearly(v)}>
              {v === 12 ? "12 · one a month" : v === 52 ? "52 · one a week" : v}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="label">Minutes a day</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {[10, 15, 20, 30, 45, 60].map((v) => (
            <button key={v} type="button" className="chip" aria-pressed={daily === v} onClick={() => setDaily(v)}>
              {v} min
            </button>
          ))}
        </div>
      </div>
      <div className="flex justify-end">
        <button type="button" className="btn btn-primary" onClick={save} disabled={!dirty || busy}>
          Save goals
        </button>
      </div>
    </div>
  );
}
