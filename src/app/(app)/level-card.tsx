import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getProgress } from "@/lib/progress";
import { getUser } from "@/lib/user";

/** Compact level + weekly quests card for Today; links to /achievements. */
export async function LevelCard() {
  const user = await getUser();
  const p = await getProgress(user);
  const done = p.quests.filter((q) => q.completed).length;
  return (
    <Link href="/achievements" className="card mt-4 block p-5 transition-colors hover:bg-secondary/30">
      <div className="flex items-center justify-between gap-3">
        <p className="label">Level {p.level.level}</p>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </div>
      <p className="mt-1 font-serif text-[21px] leading-tight tracking-tight">{p.level.title}</p>
      <div className="bar mt-3">
        <span style={{ width: `${(p.level.xpIntoLevel / p.level.xpForNext) * 100}%` }} />
      </div>
      <p className="mt-1.5 text-[12px] text-muted-foreground tabular">
        {(p.level.xpForNext - p.level.xpIntoLevel).toLocaleString("en-US")} XP to level {p.level.level + 1}
      </p>
      <div className="mt-4 flex items-center justify-between gap-2 text-[13px]">
        <span className="flex gap-1" aria-hidden="true">
          {p.quests.map((q) => (
            <span key={q.id} className={`grid h-7 w-7 place-items-center rounded-full text-[14px] ${q.completed ? "bg-success/15" : "bg-muted grayscale"}`} title={q.name}>
              {q.emoji}
            </span>
          ))}
        </span>
        <span className="text-muted-foreground tabular">
          {done}/{p.quests.length} weekly quests
        </span>
      </div>
    </Link>
  );
}
