"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { ChartColumn, Library, MessageSquare, Search, Settings, Sun, Users } from "lucide-react";
import { CommandPaletteButton } from "./command-palette";
import { FeedbackButton } from "./feedback";

const NAV = [
  { href: "/", label: "Today", Icon: Sun },
  { href: "/library", label: "Library", Icon: Library },
  { href: "/discover", label: "Discover", Icon: Search },
  { href: "/friends", label: "Friends", Icon: Users },
  { href: "/stats", label: "Stats", Icon: ChartColumn },
  { href: "/settings", label: "Settings", Icon: Settings },
];

type IsActive = (href: string) => boolean;
const none: IsActive = () => false;

function activeFor(path: string): IsActive {
  return (href) => (href === "/" ? path === "/" : path.startsWith(href) || (href === "/library" && path.startsWith("/books")) || (href === "/friends" && path.startsWith("/challenges")));
}

/** The pathname is request data, so links render inactive in the static shell and light up once it streams in. */
function WithActive({ render }: { render: (isActive: IsActive) => React.ReactNode }) {
  return <Suspense fallback={render(none)}><Active render={render} /></Suspense>;
}
function Active({ render }: { render: (isActive: IsActive) => React.ReactNode }) {
  return render(activeFor(usePathname()));
}

export function Sidebar({ streakSlot, accountSlot }: { streakSlot: React.ReactNode; accountSlot: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col gap-0.5 p-3">
      <div className="flex items-center justify-between pb-6 pr-1 pt-2">
        <Link href="/" className="flex items-center gap-2.5 px-2">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-primary font-serif text-[17px] italic leading-none text-primary-foreground">f</span>
          <span className="font-serif text-[20px] font-medium tracking-tight">Folio</span>
        </Link>
        <CommandPaletteButton />
      </div>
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
      <FeedbackButton className="mt-auto mb-2 flex items-center gap-3 rounded-md px-3 py-1.5 text-[12.5px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
        <MessageSquare className="h-3.5 w-3.5" />
        Feedback
      </FeedbackButton>
      <div>{streakSlot}</div>
      <div className="mt-2">{accountSlot}</div>
    </div>
  );
}

export function TabBar() {
  return (
    <div className="grid grid-cols-6 border-t border-border bg-card/95 backdrop-blur" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
      <WithActive
        render={(isActive) =>
          NAV.map(({ href, label, Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-w-0 flex-col items-center gap-1 py-2 text-[10px] font-medium ${active ? "text-primary" : "text-muted-foreground"}`}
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
