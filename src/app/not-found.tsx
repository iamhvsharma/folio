import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="max-w-sm">
        <p className="font-serif text-[72px] italic leading-none text-primary">404</p>
        <h1 className="mt-4 font-serif text-[28px] tracking-tight">This page isn&apos;t on any shelf</h1>
        <p className="mt-2 text-muted-foreground">The book may have been removed, or the link is off by a page.</p>
        <Link href="/" className="btn btn-primary mt-6">
          Back to Today
        </Link>
      </div>
    </div>
  );
}
