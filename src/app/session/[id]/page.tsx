import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getBookDetail, getOverview } from "@/lib/queries";
import { getUser } from "@/lib/user";
import { SessionTimer } from "./timer";

export const metadata: Metadata = { title: "Reading session" };

export default function SessionPage({ params }: PageProps<"/session/[id]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <Session params={params} />
    </Suspense>
  );
}

async function Session({ params }: Pick<PageProps<"/session/[id]">, "params">) {
  const { id } = await params;
  const user = await getUser();
  const detail = /^[0-9a-f-]{36}$/i.test(id) ? await getBookDetail(user, id) : null;
  if (!detail) notFound();
  const o = await getOverview(user);
  const b = detail.item;
  return (
    <SessionTimer
      book={{ id: b.id, title: b.title, authors: b.authors, coverUrl: b.coverUrl, currentPage: b.currentPage, pageCount: b.progressTotal, format: b.format }}
      todayMinutes={o.todayMinutes}
      dailyGoal={o.goals.daily}
    />
  );
}
