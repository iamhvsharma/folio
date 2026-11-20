import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Flame, Users } from "lucide-react";
import { Cover } from "@/components/cover";
import { inviterByCode, isFollowing } from "@/lib/friends";
import { getOverview } from "@/lib/queries";
import type { Reader } from "@/lib/user";
import { getUser } from "@/lib/user";
import { InviteCard } from "../../(app)/friends/friends-client";
import { PublicShell } from "../../s/shell";
import { AcceptInvite, GoPublic } from "./invite-client";

export const metadata: Metadata = { title: "You're invited to Folio", robots: { index: false, follow: false } };

export default function InvitePage({ params }: PageProps<"/invite/[code]">) {
  return (
    <PublicShell>
      <div className="mx-auto max-w-md pt-4">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
          <Invite params={params} />
        </Suspense>
      </div>
    </PublicShell>
  );
}

async function Invite({ params }: Pick<PageProps<"/invite/[code]">, "params">) {
  const { code } = await params;
  const inviter = await inviterByCode(code);
  if (!inviter) notFound();
  const r = inviter.reader;
  const name = r.displayName || inviter.accountName || (r.isPublic && r.handle ? `@${r.handle}` : "Your friend");
  const viewer = await getUser().catch(() => null);
  const asReader = { ...r, timeZone: r.reminderTimeZone, account: null } as Reader;
  const [o, friends] = await Promise.all([
    getOverview(asReader),
    viewer?.account ? Promise.all([isFollowing(viewer.id, r.id), isFollowing(r.id, viewer.id)]).then(([a, b]) => a && b) : false,
  ]);
  const self = viewer?.id === r.id;
  const needsProfile = !!viewer?.account && (!viewer.isPublic || !viewer.handle);
  const suggested = viewer?.account ? (viewer.handle ?? viewer.account.email.split("@")[0].toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24)) : "";

  return (
    <div className="rise">
      <div className="card p-6 text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-accent font-serif text-[26px] uppercase text-accent-foreground">{name.replace(/^@/, "").slice(0, 1)}</span>
        <p className="label mt-4">{self ? "Your invite link" : "You're invited"}</p>
        <h1 className="mt-1 font-serif text-[28px] leading-tight tracking-tight">{self ? "Bring a friend to Folio" : `Join ${name} on Folio`}</h1>
        {r.isPublic && r.handle && (
          <p className="text-muted-foreground">
            <Link href={`/u/${r.handle}`} className="hover:underline">
              @{r.handle}
            </Link>
          </p>
        )}
        <p className="mt-3 inline-flex items-center gap-1.5 text-[13.5px] text-muted-foreground tabular">
          <Flame className="h-4 w-4 fill-streak text-streak" />
          {o.streak > 0 ? `${o.streak}-day reading streak` : "Starting a fresh streak"}
        </p>

        {o.reading.length > 0 && (
          <div className="mt-5 text-left">
            <p className="label">Currently reading</p>
            <ul className="mt-2 space-y-2.5">
              {o.reading.slice(0, 3).map((b) => (
                <li key={b.id} className="flex items-center gap-3">
                  <Cover title={b.title} authors={b.authors} coverUrl={b.coverUrl} className="w-9 shrink-0" />
                  <div className="min-w-0">
                    <p className="truncate font-serif text-[15px] leading-tight">{b.title}</p>
                    <p className="truncate text-[12.5px] text-muted-foreground">{b.authors}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {self ? (
          <p className="mt-6 text-[13.5px] text-muted-foreground">This is your own link. Send it to a friend, and you&apos;ll follow each other when they join.</p>
        ) : !viewer?.account ? (
          <>
            <p className="mt-6 text-[13.5px] text-muted-foreground">
              Folio is free. You need an account to follow {name}, so you can see each other&apos;s reading and race the weekly league. Anything you&apos;ve logged in this browser comes with you.
            </p>
            <Link href={`/sign-in?next=${encodeURIComponent(`/invite/${code}`)}`} className="btn btn-primary btn-lg mt-4 w-full">
              <Users className="h-4 w-4" />
              Sign in to join {name}
            </Link>
          </>
        ) : friends ? (
          <>
            <p className="mt-6 text-[13.5px] text-muted-foreground">You and {name} already follow each other.</p>
            {needsProfile ? (
              <GoPublic name={name} suggested={suggested} />
            ) : (
              <Link href="/friends" className="btn btn-primary mt-4 w-full">
                Open Friends
              </Link>
            )}
          </>
        ) : (
          <AcceptInvite code={code} name={name} needsProfile={needsProfile} suggested={suggested} />
        )}
      </div>
      {self && <InviteCard code={code} prominent isPublic={r.isPublic} />}
    </div>
  );
}
