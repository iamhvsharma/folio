import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Download, Upload } from "lucide-react";
import { AccentPicker, ThemePicker } from "@/components/theme";
import { getUser } from "@/lib/user";
import { AccountSection } from "./account-section";
import { GoalsForm } from "./goals-form";
import { RemindersForm } from "./reminders-form";

export const metadata: Metadata = { title: "Settings" };

const Loading = ({ h = "h-16" }: { h?: string }) => <div className={`mt-4 ${h} animate-pulse rounded-lg bg-muted`} />;

export default function SettingsPage() {
  return (
    <div className="rise max-w-2xl">
      <h1 className="font-serif text-[30px] tracking-tight md:text-[36px]">Settings</h1>
      <section className="card mt-7 p-5 md:p-6">
        <h2 className="font-serif text-[21px] tracking-tight">Account</h2>
        <Suspense fallback={<Loading />}>
          <Account />
        </Suspense>
      </section>
      <section className="card mt-4 p-5 md:p-6">
        <h2 className="font-serif text-[21px] tracking-tight">Goals</h2>
        <p className="mt-1 text-[13.5px] text-muted-foreground">Small and steady beats big and abandoned.</p>
        <Suspense fallback={<Loading h="h-48" />}>
          <Goals />
        </Suspense>
      </section>
      <section className="card mt-4 p-5 md:p-6">
        <h2 className="font-serif text-[21px] tracking-tight">Reading reminders</h2>
        <p className="mt-1 text-[13.5px] text-muted-foreground">A nudge on the days you choose, only if you haven&apos;t read yet that day.</p>
        <Suspense fallback={<Loading h="h-32" />}>
          <Reminders />
        </Suspense>
      </section>
      <section className="card mt-4 p-5 md:p-6">
        <h2 className="font-serif text-[21px] tracking-tight">Appearance</h2>
        <p className="mt-1 mb-4 text-[13.5px] text-muted-foreground">Folio follows your system by default.</p>
        <ThemePicker />
        <p className="label mt-6 mb-3">Accent color</p>
        <AccentPicker />
      </section>
      <section className="card mt-4 p-5 md:p-6">
        <h2 className="font-serif text-[21px] tracking-tight">Your data</h2>
        <p className="mt-1 text-[13.5px] text-muted-foreground">Bring your library in from Goodreads or StoryGraph, or take it with you as a CSV at any time.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/import" className="btn btn-secondary">
            <Upload className="h-4 w-4" />
            Import CSV
          </Link>
          <a href="/api/export" className="btn btn-outline" download>
            <Download className="h-4 w-4" />
            Export library
          </a>
        </div>
      </section>
    </div>
  );
}

async function Account() {
  const { account } = await getUser();
  return <AccountSection account={account && { email: account.email, name: account.name }} />;
}

async function Goals() {
  const user = await getUser();
  return <GoalsForm yearly={user.yearlyBookGoal} daily={user.dailyMinutesGoal} />;
}

async function Reminders() {
  const user = await getUser();
  return <RemindersForm days={user.reminderDays} time={user.reminderTime} email={user.account?.email ?? null} />;
}
