import Link from "next/link";

/** Minimal public frame for shared pages: logo, content, a soft CTA. */
export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 py-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-primary font-serif text-[17px] italic leading-none text-primary-foreground">f</span>
          <span className="font-serif text-[20px] font-medium tracking-tight">Folio</span>
        </Link>
        <Link href="/" className="btn btn-outline btn-sm">
          Start your own library
        </Link>
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-20">{children}</main>
    </div>
  );
}
