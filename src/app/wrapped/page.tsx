import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getWrapped } from "@/lib/insights";
import { getUser } from "@/lib/user";
import { buildSlides, isEmpty } from "@/lib/wrapped-slides";
import { WrappedStory } from "./story";

export const metadata: Metadata = { title: "Your year in reading" };

export default function WrappedPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <Wrapped />
    </Suspense>
  );
}

async function Wrapped() {
  const w = await getWrapped(await getUser());
  if (isEmpty(w)) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background px-6 text-center">
        <div className="rise max-w-sm">
          <p className="label">{w.year} in reading</p>
          <h1 className="mt-3 font-serif text-[30px] leading-tight tracking-tight">Nothing to wrap up yet</h1>
          <p className="mt-3 text-[14px] text-muted-foreground">Log a reading session or finish a book, and your year in review will appear here.</p>
          <Link href="/" className="btn btn-primary mt-6">
            Start reading
          </Link>
        </div>
      </main>
    );
  }
  return <WrappedStory slides={buildSlides(w)} covers={w.covers} topCover={w.topBook} />;
}
