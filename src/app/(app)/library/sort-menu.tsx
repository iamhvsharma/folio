"use client";

import Link from "next/link";
import { ArrowUpDown, Check, ChevronDown } from "lucide-react";
import { Menu } from "@/components/ui";
import type { SortKey } from "@/lib/queries";

const LABEL: Record<SortKey, string> = {
  updated: "Recently updated",
  finished: "Date finished",
  rating: "Your rating",
  title: "Title",
  author: "Author",
};

export function SortMenu({ current, hrefs }: { current: SortKey; hrefs: Record<SortKey, string> }) {
  return (
    <Menu
      label="Sort books"
      width="w-52"
      buttonClassName="btn btn-outline btn-sm"
      button={
        <>
          <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" />
          {LABEL[current]}
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </>
      }
    >
      {(close) => (
        <>
          <div className="label px-2 py-1.5">Sort by</div>
          {(Object.keys(LABEL) as SortKey[]).map((k) => (
            <Link
              key={k}
              href={hrefs[k]}
              role="menuitemradio"
              aria-checked={k === current}
              onClick={close}
              className={`menu-item justify-between ${k === current ? "bg-secondary font-medium" : ""}`}
            >
              {LABEL[k]}
              {k === current && <Check className="h-3.5 w-3.5 text-primary" />}
            </Link>
          ))}
        </>
      )}
    </Menu>
  );
}
