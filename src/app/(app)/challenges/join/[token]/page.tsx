import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { and, eq, sql } from "drizzle-orm";
import { Trophy, Users } from "lucide-react";
import { db, schema } from "@/db";
import { KIND_LABEL } from "@/lib/social";
import { formatDay } from "@/lib/stats";
import { getUser } from "@/lib/user";
import { JoinButton } from "./join-button";

export default function JoinPage({ params }: PageProps<"/challenges/join/[token]">) {
  return (
    <div className="rise mx-auto max-w-md pt-6">
      <Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-muted" />}>
        <Join params={params} />
      </Suspense>
    </div>
  );
}

async function Join({ params }: Pick<PageProps<"/challenges/join/[token]">, "params">) {
  const { token } = await params;
  if (!/^[\w-]{10,40}$/.test(token)) notFound();
  const user = await getUser();
  const [c] = await db
    .select({
      id: schema.challenges.id,
      name: schema.challenges.name,
      kind: schema.challenges.kind,
      target: schema.challenges.target,
      startsOn: schema.challenges.startsOn,
      endsOn: schema.challenges.endsOn,
      bookTitle: schema.books.title,
      members: sql<number>`(select count(*)::int from challenge_members m where m.challenge_id = ${schema.challenges.id})`,
    })
    .from(schema.challenges)
    .leftJoin(schema.books, eq(schema.books.id, schema.challenges.bookId))
    .where(eq(schema.challenges.inviteToken, token));
  if (!c) notFound();
  const [already] = await db
    .select({ id: schema.challengeMembers.challengeId })
    .from(schema.challengeMembers)
    .where(and(eq(schema.challengeMembers.challengeId, c.id), eq(schema.challengeMembers.userId, user.id)));

  return (
    <div className="card p-6 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
        <Trophy className="h-6 w-6" />
      </span>
      <p className="label mt-4">You&apos;re invited to</p>
      <h1 className="mt-1 font-serif text-[28px] leading-tight tracking-tight">{c.name}</h1>
      <p className="mt-2 text-muted-foreground">
        {c.kind === "book" ? `A buddy read of ${c.bookTitle ?? "a book"}` : `${KIND_LABEL[c.kind].label}: ${c.target?.toLocaleString("en-US")} ${KIND_LABEL[c.kind].unit} each`}
      </p>
      <p className="mt-1 text-[13px] text-muted-foreground tabular">
        {formatDay(c.startsOn, { month: "short", day: "numeric" })} – {formatDay(c.endsOn, { month: "short", day: "numeric" })} ·{" "}
        <Users className="inline h-3.5 w-3.5" /> {c.members} reader{c.members === 1 ? "" : "s"}
      </p>
      {already ? (
        <Link href={`/challenges/${c.id}`} className="btn btn-primary mt-6 w-full">
          You&apos;re in. Open the challenge
        </Link>
      ) : (
        <JoinButton token={token} isBook={c.kind === "book"} />
      )}
      {!user.account && (
        <p className="mt-4 text-[12.5px] text-muted-foreground">
          Tip: <Link href="/sign-in" className="underline underline-offset-2">sign in</Link> so your name shows on the leaderboard and syncs across devices.
        </p>
      )}
    </div>
  );
}
