import { Suspense } from "react";
import { Flame } from "lucide-react";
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

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 border-r border-border bg-background lg:block">
        <Sidebar streakSlot={<Suspense fallback={<div className="h-[92px] animate-pulse rounded-lg bg-muted" />}><SidebarStreak /></Suspense>} />
      </aside>
      <main className="min-w-0 flex-1 pb-24 lg:pb-0">
        <div className="mx-auto max-w-[1120px] px-5 py-6 md:px-10 md:py-9">{children}</div>
      </main>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 lg:hidden">
        <TabBar />
      </nav>
    </div>
  );
}
