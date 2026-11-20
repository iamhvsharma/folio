import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Trophy, Users } from "lucide-react";
import { getLibrary } from "@/lib/queries";
import { KIND_LABEL, listMyChallenges } from "@/lib/social";
import { dayKey, formatDay } from "@/lib/stats";
import { getUser } from "@/lib/user";
import { NewChallenge } from "./new-challenge";

export const metadata: Metadata = { title: "Challenges" };

export default function ChallengesPage() {
  return (
    <div className="rise max-w-3xl">
      <Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-muted" />}>
        <Challenges />
      </Suspense>
    </div>
  );
}

async function Challenges() {
  const user = await getUser();
  const [challenges, library] = await Promise.all([listMyChallenges(user.id), getLibrary(user.id)]);
  const today = dayKey(new Date(), user.timeZone);
  const books = library
    .filter((b) => !b.olKey.startsWith("manual:"))
    .map((b) => ({ id: b.id, title: b.title, authors: b.authors }));
  const active = challenges.filter((c) => c.ends_on >= today);
  const past = challenges.filter((c) => c.ends_on < today);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-[30px] tracking-tight md:text-[36px]">Challenges</h1>
          <p className="mt-1 text-muted-foreground">Read together: shared goals and buddy reads with friends.</p>
        </div>
        <NewChallenge books={books} today={today} />
      </div>

      {challenges.length === 0 ? (
        <div className="mt-8 grid place-items-center rounded-xl border border-dashed border-input px-6 py-14 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
            <Trophy className="h-6 w-6" />
          </span>
          <h3 className="mt-4 font-serif text-[22px] tracking-tight">Reading is better with company</h3>
          <p className="mt-2 max-w-sm text-muted-foreground">
            Start a challenge like “600 minutes in December” or a buddy read of one book, then send the invite link to friends.
          </p>
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {[
            { title: "Active", items: active },
            { title: "Finished", items: past },
          ]
            .filter((g) => g.items.length)
            .map((g) => (
              <section key={g.title}>
                <p className="label mb-3">{g.title}</p>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {g.items.map((c) => (
                    <li key={c.id}>
                      <Link href={`/challenges/${c.id}`} className="card block p-5 transition-colors hover:bg-secondary/30">
                        <p className="font-serif text-[19px] leading-tight">{c.name}</p>
                        <p className="mt-1 text-[13px] text-muted-foreground">
                          {c.kind === "book" ? `Buddy read · ${c.book_title ?? "a book"}` : `${KIND_LABEL[c.kind].label} · goal ${c.target?.toLocaleString("en-US")} ${KIND_LABEL[c.kind].unit}`}
                        </p>
                        <p className="mt-3 flex items-center justify-between text-[12.5px] text-muted-foreground tabular">
                          <span>
                            {formatDay(c.starts_on, { month: "short", day: "numeric" })} – {formatDay(c.ends_on, { month: "short", day: "numeric" })}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" />
                            {c.members}
                          </span>
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
        </div>
      )}
    </>
  );
}
