import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowDownLeft, ArrowUpRight, ChevronLeft } from "lucide-react";
import { Cover } from "@/components/cover";
import { getActiveLoans } from "@/lib/queries";
import { dayKey, formatDay } from "@/lib/stats";
import { getUser } from "@/lib/user";
import { ReturnButton } from "./return-button";

export const metadata: Metadata = { title: "Loans" };

export default function LoansPage() {
  return (
    <div className="rise max-w-3xl">
      <Link href="/library" className="btn btn-ghost btn-sm -ml-3 text-muted-foreground">
        <ChevronLeft className="h-4 w-4" />
        Library
      </Link>
      <h1 className="mt-2 font-serif text-[30px] tracking-tight md:text-[36px]">Loans</h1>
      <p className="mt-1 text-muted-foreground">Books you&apos;ve lent out and books you&apos;re borrowing.</p>
      <Suspense fallback={<div className="mt-8 h-48 animate-pulse rounded-xl bg-muted" />}>
        <Loans />
      </Suspense>
    </div>
  );
}

async function Loans() {
  const user = await getUser();
  const loans = await getActiveLoans(user.id);
  const today = dayKey(new Date(), user.timeZone);
  const groups = [
    { title: "Lent out", items: loans.filter((l) => l.direction === "lent"), Icon: ArrowUpRight },
    { title: "Borrowed", items: loans.filter((l) => l.direction === "borrowed"), Icon: ArrowDownLeft },
  ];

  if (!loans.length) {
    return (
      <div className="mt-8 rounded-xl border border-dashed border-input px-6 py-12 text-center">
        <h3 className="font-serif text-[22px] tracking-tight">No books out right now</h3>
        <p className="mx-auto mt-2 max-w-sm text-muted-foreground">Open any book and use “Lend or borrow” to keep track of who has it and when it&apos;s due back.</p>
      </div>
    );
  }

  return (
    <div className="mt-8 space-y-8">
      {groups
        .filter((g) => g.items.length)
        .map(({ title, items, Icon }) => (
          <section key={title}>
            <h2 className="flex items-center gap-2 font-serif text-[21px] tracking-tight">
              <Icon className="h-4 w-4 text-primary" />
              {title}
            </h2>
            <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card">
              {items.map((l) => {
                const overdue = l.dueOn && l.dueOn < today;
                return (
                  <li key={l.id} className="flex items-center gap-4 px-4 py-3">
                    <Link href={`/books/${l.userBookId}`} className="flex min-w-0 flex-1 items-center gap-4">
                      <Cover title={l.title} authors={l.authors} coverUrl={l.coverUrl} className="w-10" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{l.title}</span>
                        <span className="block truncate text-[12.5px] text-muted-foreground">
                          {l.direction === "lent" ? "With " : "From "}
                          {l.person} · since {formatDay(l.startedOn, { month: "short", day: "numeric" })}
                        </span>
                      </span>
                    </Link>
                    {l.dueOn && (
                      <span className={`badge hidden sm:inline-flex ${overdue ? "bg-destructive/12 text-destructive" : "badge-want"}`}>
                        {overdue ? "Overdue · " : "Due "}
                        {formatDay(l.dueOn, { month: "short", day: "numeric" })}
                      </span>
                    )}
                    <ReturnButton id={l.id} />
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
    </div>
  );
}
