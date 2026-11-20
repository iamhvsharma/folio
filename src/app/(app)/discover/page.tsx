import type { Metadata } from "next";
import { Suspense } from "react";
import { Discover } from "./discover";

export const metadata: Metadata = { title: "Discover" };

export default function DiscoverPage() {
  return (
    <div className="rise">
      <h1 className="font-serif text-[30px] tracking-tight md:text-[36px]">Find your next book</h1>
      <p className="mt-1 text-muted-foreground">Search by title, author or ISBN.</p>
      <Suspense fallback={<div className="mt-6 h-14 animate-pulse rounded-xl bg-muted" />}>
        <Discover />
      </Suspense>
    </div>
  );
}
