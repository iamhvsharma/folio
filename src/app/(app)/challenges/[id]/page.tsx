import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { ChevronLeft, Crown } from "lucide-react";
import { db, schema } from "@/db";
import { Cover } from "@/components/cover";
import { HttpError } from "@/lib/api";
import { challengeLeaderboard, KIND_LABEL, memberChallenge } from "@/lib/social";
import { dayKey, formatDay } from "@/lib/stats";
import { getUser } from "@/lib/user";
import { ChallengeActions, InviteLink } from "./challenge-client";

export default function ChallengePage({ params }: PageProps<"/challenges/[id]">) {
  return (
    <div className="rise max-w-3xl">
      <Link href="/challenges" className="btn btn-ghost btn-sm -ml-3 text-muted-foreground">
        <ChevronLeft className="h-4 w-4" />
        Challenges
      </Link>
      <Suspense fallback={<div className="mt-4 h-72 animate-pulse rounded-xl bg-muted" />}>
        <Challenge params={params} />
      </Suspense>
    </div>
  );
}

async function Challenge({ params }: Pick<PageProps<"/challenges/[id]">, "params">) {
  const { id } = await params;
  const user = await getUser();
  const c = await memberChallenge(user.id, id).catch((e) => {
    if (e instanceof HttpError) notFound();
    throw e;
  });
  const [board, book] = await Promise.all([
    challengeLeaderboard(c),
    c.bookId ? db.select().from(schema.books).where(eq(schema.books.id, c.bookId)).then((r) => r[0]) : null,
  ]);
  const today = dayKey(new Date(), user.timeZone);
  const status = today < c.startsOn ? `Starts ${formatDay(c.startsOn, { month: "short", day: "numeric" })}` : today > c.endsOn ? "Finished" : `${Math.round((Date.parse(c.endsOn) - Date.parse(today)) / 864e5)} days left`;
  const unit = KIND_LABEL[c.kind].unit;
  const fmt = (v: number) => (c.kind === "book" ? `${v}%` : `${v.toLocaleString("en-US")} ${unit}`);

  return (
    <>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="label">{c.kind === "book" ? "Buddy read" : KIND_LABEL[c.kind].label}</p>
          <h1 className="mt-1 font-serif text-[30px] leading-tight tracking-tight md:text-[36px]">{c.name}</h1>
          <p className="mt-1 text-muted-foreground tabular">
            {formatDay(c.startsOn, { month: "short", day: "numeric" })} – {formatDay(c.endsOn, { month: "short", day: "numeric", year: "numeric" })} · {status}
            {c.target ? ` · goal ${fmt(c.target)} each` : ""}
          </p>
        </div>
        <ChallengeActions id={c.id} isOwner={c.ownerId === user.id} />
      </div>

      {book && (
        <div className="card mt-6 flex items-center gap-4 p-4">
          <Cover title={book.title} authors={book.authors} coverUrl={book.coverUrl} className="w-12" />
          <div className="min-w-0">
            <p className="truncate font-serif text-[18px]">{book.title}</p>
            <p className="truncate text-[13px] text-muted-foreground">{book.authors}</p>
          </div>
        </div>
      )}

      <section className="card mt-6 p-5 md:p-6">
        <h2 className="font-serif text-[21px] tracking-tight">Leaderboard</h2>
        <ol className="mt-4 space-y-4">
          {board.map((m) => (
            <li key={m.userId} className="flex items-center gap-3">
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold tabular ${m.rank === 1 && m.value > 0 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                {m.rank === 1 && m.value > 0 ? <Crown className="h-4 w-4" /> : m.rank}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[14px] font-medium">
                    {m.name}
                    {m.userId === user.id && <span className="ml-1.5 text-muted-foreground">(you)</span>}
                  </span>
                  <span className="shrink-0 text-[13px] text-muted-foreground tabular">{fmt(m.value)}</span>
                </div>
                <div className="bar mt-1.5">
                  <span style={{ width: `${m.percent}%` }} />
                </div>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-5 text-[12px] text-muted-foreground">
          {c.kind === "book" ? "Progress through the book in each reader's own library." : "Counts sessions logged between the start and end dates."}
        </p>
      </section>

      <InviteLink token={c.inviteToken} />
    </>
  );
}
