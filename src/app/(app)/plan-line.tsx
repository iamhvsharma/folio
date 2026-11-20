"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarCheck, CalendarClock, CircleCheck, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/client";
import { formatDay } from "@/lib/stats";

type Plan = {
  id: string;
  title: string;
  format: "paper" | "ebook" | "audio";
  targetDate: string | null;
  suggestedDate: string;
  overdue: boolean;
  needToday: number | null;
  doneToday: number;
  left: number;
};

const unit = (f: Plan["format"], n: number) => (f === "paper" ? `${n} page${n === 1 ? "" : "s"}` : f === "ebook" ? `${n}%` : `${n} min`);

/** One line under a book on Today: what to read today to land on its finish-by date. */
export function PlanLine({ plan }: { plan: Plan }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const short = (d: string) => formatDay(d, { weekday: "short", month: "short", day: "numeric" });

  async function setTarget(date: string) {
    setBusy(true);
    try {
      await api(`/api/library/${plan.id}`, "PATCH", { targetDate: date });
      toast.success(`Finish by ${short(date)}`, { description: plan.title });
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (plan.left === 0) return null;

  if (!plan.targetDate) {
    return (
      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-[12.5px]">
        <CalendarClock className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-muted-foreground">No finish date yet.</span>
        <button type="button" className="font-medium text-primary hover:underline" disabled={busy} onClick={() => setTarget(plan.suggestedDate)}>
          Aim for {short(plan.suggestedDate)}
        </button>
      </div>
    );
  }

  const need = plan.needToday ?? 0;
  const done = plan.doneToday >= need;
  const pct = need > 0 ? Math.min(100, (plan.doneToday / need) * 100) : 100;

  return (
    <div
      className={`mt-3 rounded-lg px-3 py-2 text-[12.5px] ${plan.overdue ? "bg-destructive/10 text-destructive" : done ? "bg-success/10 text-success" : "bg-accent text-accent-foreground"}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        {plan.overdue ? <TriangleAlert className="h-3.5 w-3.5" /> : done ? <CircleCheck className="h-3.5 w-3.5" /> : <CalendarCheck className="h-3.5 w-3.5" />}
        <span className="min-w-0 flex-1">
          {plan.overdue
            ? `Past your ${short(plan.targetDate)} finish date. ${unit(plan.format, plan.left)} left.`
            : done
              ? `On track for ${short(plan.targetDate)}. Today's ${unit(plan.format, need)} done.`
              : `Read ${unit(plan.format, need - plan.doneToday)} more today to finish by ${short(plan.targetDate)}.`}
        </span>
        {plan.overdue && (
          <button type="button" className="font-medium underline-offset-2 hover:underline" disabled={busy} onClick={() => setTarget(plan.suggestedDate)}>
            Move to {short(plan.suggestedDate)}
          </button>
        )}
      </div>
      {!plan.overdue && need > 0 && (
        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-current/15">
          <span className="block h-full rounded-full bg-current transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}
