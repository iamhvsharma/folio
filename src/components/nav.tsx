"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { ChartColumn, Library, Search, Settings, Sun, UserRound } from "lucide-react";

const NAV = [
  { href: "/", label: "Today", Icon: Sun },
  { href: "/library", label: "Library", Icon: Library },
  { href: "/discover", label: "Discover", Icon: Search },
  { href: "/stats", label: "Stats", Icon: ChartColumn },
  { href: "/settings", label: "Settings", Icon: Settings },
];

type IsActive = (href: string) => boolean;
const none: IsActive = () => false;

function activeFor(path: string): IsActive {
  return (href) => (href === "/" ? path === "/" : path.startsWith(href) || (href === "/library" && path.startsWith("/books")));
}

/** The pathname is request data, so links render inactive in the static shell and light up once it streams in. */
function WithActive({ render }: { render: (isActive: IsActive) => React.ReactNode }) {
  return <Suspense fallback={render(none)}><Active render={render} /></Suspense>;
}
function Active({ render }: { render: (isActive: IsActive) => React.ReactNode }) {
  return render(activeFor(usePathname()));
}

export function Sidebar({ streakSlot }: { streakSlot: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col gap-0.5 p-3">
      <Link href="/" className="flex items-center gap-2.5 px-2 pb-6 pt-2">
        <span className="grid h-7 w-7 place-items-center rounded-md bg-primary font-serif text-[17px] italic leading-none text-primary-foreground">f</span>
        <span className="font-serif text-[20px] font-medium tracking-tight">Folio</span>
      </Link>
      <WithActive
        render={(isActive) =>
          NAV.map(({ href, label, Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-[13.5px] transition-colors hover:bg-secondary hover:text-foreground ${
                  active ? "bg-secondary font-medium text-foreground" : "text-muted-foreground"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-primary" : ""}`} />
                {label}
              </Link>
            );
          })
        }
      />
      <div className="mt-auto">{streakSlot}</div>
      <div className="mt-2 flex items-center gap-2.5 rounded-md px-2 py-2">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-accent text-accent-foreground">
          <UserRound className="h-3.5 w-3.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px]">Guest reader</span>
          <span className="block truncate text-[11.5px] text-muted-foreground">Saved in this browser</span>
        </span>
      </div>
    </div>
  );
}

export function TabBar() {
  return (
    <div className="grid grid-cols-5 border-t border-border bg-card/95 backdrop-blur" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
      <WithActive
        render={(isActive) =>
          NAV.map(({ href, label, Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-1 py-2 text-[10.5px] font-medium ${active ? "text-primary" : "text-muted-foreground"}`}
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            );
          })
        }
      />
    </div>
  );
}
