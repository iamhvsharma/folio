import Link from "next/link";
import { BellRing } from "lucide-react";
import { nudgesToday } from "@/lib/friends";
import type { Reader } from "@/lib/user";

/** "Maya nudged you" on Today, until you've read. */
export async function NudgeBanner({ user, readToday }: { user: Reader; readToday: boolean }) {
  if (readToday || !user.account) return null;
  const names = await nudgesToday(user);
  if (!names.length) return null;
  const who = names.length === 1 ? names[0] : names.length === 2 ? `${names[0]} and ${names[1]}` : `${names[0]} and ${names.length - 1} others`;
  return (
    <Link href="/friends" className="mt-4 flex items-center gap-2.5 rounded-lg border border-primary/25 bg-primary/5 px-3.5 py-2.5 text-[13.5px] hover:bg-primary/10" role="status">
      <BellRing className="h-4 w-4 shrink-0 text-primary" />
      <span className="min-w-0">
        <span className="font-medium">{who}</span> nudged you today. Time for a few pages?
      </span>
    </Link>
  );
}
