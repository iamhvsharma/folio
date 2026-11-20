import type { Metadata } from "next";
import { Suspense } from "react";
import { ThemePicker } from "@/components/theme";
import { getUser } from "@/lib/user";
import { GoalsForm } from "./goals-form";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="rise max-w-2xl">
      <h1 className="font-serif text-[30px] tracking-tight md:text-[36px]">Settings</h1>
      <section className="card mt-7 p-5 md:p-6">
        <h2 className="font-serif text-[21px] tracking-tight">Goals</h2>
        <p className="mt-1 text-[13.5px] text-muted-foreground">Small and steady beats big and abandoned.</p>
        <Suspense fallback={<div className="mt-6 h-48 animate-pulse rounded-lg bg-muted" />}>
          <Goals />
        </Suspense>
      </section>
      <section className="card mt-4 p-5 md:p-6">
        <h2 className="font-serif text-[21px] tracking-tight">Appearance</h2>
        <p className="mt-1 mb-4 text-[13.5px] text-muted-foreground">Folio follows your system by default.</p>
        <ThemePicker />
      </section>
      <section className="card mt-4 p-5 md:p-6">
        <h2 className="font-serif text-[21px] tracking-tight">Your data</h2>
        <p className="mt-1 text-[13.5px] text-muted-foreground">
          No account needed: your library is tied to this browser. Clearing site data starts you fresh. Accounts and sync are coming next.
        </p>
      </section>
    </div>
  );
}

async function Goals() {
  const user = await getUser();
  return <GoalsForm yearly={user.yearlyBookGoal} daily={user.dailyMinutesGoal} />;
}
