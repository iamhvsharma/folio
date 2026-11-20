import Link from "next/link";
import { Suspense } from "react";
import { Flame, UserRound } from "lucide-react";
import { CommandPalette } from "@/components/command-palette";
import { FeedbackDialog } from "@/components/feedback";
import { Identify } from "@/components/identify";
import { Sidebar, TabBar } from "@/components/nav";
import { getOverview } from "@/lib/queries";
import { getUser } from "@/lib/user";

async function SidebarStreak() {
  const o = await getOverview(await getUser());
  const left = Math.max(o.goals.daily - o.todayMinutes, 0);
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="flex items-center gap-2 text-[13px] font-medium">
        <Flame className="h-4 w-4 fill-streak text-streak" />
        <span className="tabular">{o.streak}-day streak</span>
      </div>
      <p className="mt-1 text-[12px] text-muted-foreground">
        {left > 0 ? `${left} min left in today's goal.` : "Today's goal is done. Nice."}
      </p>
      <div className="bar mt-2.5">
        <span style={{ width: `${Math.min(100, (o.todayMinutes / o.goals.daily) * 100)}%` }} />
      </div>
    </div>
  );
}

async function IdentifyReader() {
  return <Identify readerId={(await getUser()).id} />;
}

async function AccountChip() {
  const { account } = await getUser();
  if (!account) {
    return (
      <Link href="/sign-in" className="flex items-center gap-2.5 rounded-md px-2 py-2 hover:bg-secondary">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-accent text-accent-foreground">
          <UserRound className="h-3.5 w-3.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px]">Guest reader</span>
          <span className="block truncate text-[11.5px] text-primary">Sign in to sync</span>
        </span>
      </Link>
    );
  }
  const label = account.name && account.name !== account.email.split("@")[0] ? account.name : account.email;
  return (
    <Link href="/settings" className="flex items-center gap-2.5 rounded-md px-2 py-2 hover:bg-secondary">
      <span className="grid h-7 w-7 place-items-center rounded-full bg-accent text-[11px] font-semibold uppercase text-accent-foreground">
        {label.slice(0, 2)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px]">{label}</span>
        <span className="block truncate text-[11.5px] text-muted-foreground">Synced to your account</span>
      </span>
    </Link>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 border-r border-border bg-background lg:block">
        <Sidebar
          streakSlot={
            <Suspense fallback={<div className="h-[92px] animate-pulse rounded-lg bg-muted" />}>
              <SidebarStreak />
            </Suspense>
          }
          accountSlot={
            <Suspense fallback={<div className="h-11 animate-pulse rounded-md bg-muted" />}>
              <AccountChip />
            </Suspense>
          }
        />
      </aside>
      <main className="min-w-0 flex-1 pb-24 lg:pb-0">
        <div className="mx-auto max-w-[1120px] px-5 py-6 md:px-10 md:py-9">{children}</div>
      </main>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 lg:hidden">
        <TabBar />
      </nav>
      <FeedbackDialog />
      <Suspense fallback={null}>
        <CommandPalette />
      </Suspense>
      {process.env.NEXT_PUBLIC_POSTHOG_KEY && (
        <Suspense fallback={null}>
          <IdentifyReader />
        </Suspense>
      )}
    </div>
  );
}
