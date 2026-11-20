import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Importer } from "./importer";

export const metadata: Metadata = { title: "Import" };

export default function ImportPage() {
  return (
    <div className="rise max-w-3xl">
      <nav className="flex items-center gap-1.5 text-[13px] text-muted-foreground" aria-label="Breadcrumb">
        <Link href="/settings" className="hover:text-foreground">
          Settings
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-foreground">Import</span>
      </nav>
      <h1 className="mt-4 font-serif text-[30px] tracking-tight md:text-[36px]">Bring your library over</h1>
      <p className="mt-1 max-w-xl text-muted-foreground">
        Upload the CSV you exported from Goodreads or StoryGraph (or a Folio export). You&apos;ll see every book before anything is added, and books already in your library are updated, not duplicated.
      </p>
      <Importer />
    </div>
  );
}
