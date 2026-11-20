"use client";

import { useState } from "react";
import { Importer } from "./importer";
import { KindleImporter } from "./kindle-importer";

const TABS = [
  {
    id: "csv",
    label: "Goodreads / StoryGraph",
    intro:
      "Upload the CSV you exported from Goodreads or StoryGraph (or a Folio export). You'll see every book before anything is added, and books already in your library are updated, not duplicated.",
  },
  {
    id: "kindle",
    label: "Kindle highlights",
    intro:
      "Bring in the highlights and notes from your Kindle. They're saved as quotes and notes on the right book, with page numbers where Kindle has them.",
  },
] as const;

export function ImportTabs() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("csv");
  const current = TABS.find((t) => t.id === tab)!;
  return (
    <>
      <p className="mt-1 max-w-xl text-muted-foreground">{current.intro}</p>
      <div className="no-scrollbar mt-6 max-w-full overflow-x-auto">
        <div className="tabs" role="tablist" aria-label="Import source">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className="tab" onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {tab === "csv" ? <Importer /> : <KindleImporter />}
    </>
  );
}
