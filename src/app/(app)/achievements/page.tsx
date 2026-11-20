import type { Metadata } from "next";
import { Suspense } from "react";
import { Check, Lock } from "lucide-react";
import { PageSkeleton } from "@/components/skeleton";
import { XP } from "@/lib/achievements";
import { getProgress } from "@/lib/progress";
import { dayKey, formatDay } from "@/lib/stats";
import { getUser } from "@/lib/user";

export const metadata: Metadata = { title: "Achievements" };

export default function AchievementsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Achievements />
    </Suspense>
  );
}

const n = (v: number) => v.toLocaleString("en-US");

async function Achievements() {
  const user = await getUser();
  const p = await getProgress(user);
  const unlocked = p.badges.filter((b) => b.unlockedAt).length;
  const questsDone = p.quests.filter((q) => q.completed).length;

  return (
    <div className="rise max-w-4xl">
      <h1 className="font-serif text-[30px] tracking-tight md:text-[36px]">Achievements</h1>
      <p className="mt-1 text-muted-foreground">Badges, levels and weekly quests, all earned by reading.</p>

      <div className="mt-7 grid gap-4 lg:grid-cols-5">
        <section className="card p-5 md:p-6 lg:col-span-2" aria-labelledby="level-title">
          <p className="label">Level</p>
          <p className="mt-2 flex items-baseline gap-3">
            <span className="font-serif text-[52px] leading-none tabular">{p.level.level}</span>
            <span id="level-title" className="font-serif text-[22px] leading-tight tracking-tight">
              {p.level.title}
            </span>
          </p>
          <div className="bar mt-5 h-2.5" role="progressbar" aria-label="XP to next level" aria-valuemin={0} aria-valuemax={p.level.xpForNext} aria-valuenow={p.level.xpIntoLevel}>
            <span style={{ width: `${(p.level.xpIntoLevel / p.level.xpForNext) * 100}%` }} />
          </div>
          <p className="mt-2 flex justify-between text-[12px] text-muted-foreground tabular">
            <span>{n(p.xp)} XP</span>
            <span>
              {n(p.level.xpForNext - p.level.xpIntoLevel)} XP to level {p.level.level + 1}
            </span>
          </p>
          <p className="mt-4 text-[12.5px] leading-relaxed text-muted-foreground">
            1 XP per minute read, {XP.book} per finished book, {XP.note} per note or quote and {XP.quest} per weekly quest.
          </p>
        </section>

        <section className="card p-5 md:p-6 lg:col-span-3" aria-labelledby="quests-title">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="quests-title" className="label">
              This week&apos;s quests
            </h2>
            <span className="text-[12px] text-muted-foreground tabular">
              {questsDone}/{p.quests.length} done · new quests on Monday
            </span>
          </div>
          <ul className="mt-4 space-y-4">
            {p.quests.map((q) => (
              <li key={q.id} className="flex items-center gap-3">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-[20px] ${q.completed ? "bg-success/12" : "bg-muted"}`} aria-hidden="true">
                  {q.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center justify-between gap-2 text-[14px]">
                    <span className="truncate font-medium">{q.name}</span>
                    {q.completed ? (
                      <span className="badge shrink-0 bg-success/12 text-success">
                        <Check className="h-3 w-3" />+{XP.quest} XP
                      </span>
                    ) : (
                      <span className="shrink-0 text-[12px] text-muted-foreground tabular">
                        {n(q.value)} / {n(q.target)}
                      </span>
                    )}
                  </p>
                  <div className="bar mt-2">
                    <span className={q.completed ? "bg-success" : ""} style={{ width: `${(q.value / q.target) * 100}%` }} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-8" aria-labelledby="badges-title">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="badges-title" className="font-serif text-[21px] tracking-tight">
            Badge cabinet
          </h2>
          <span className="text-[13px] text-muted-foreground tabular">
            {unlocked} of {p.badges.length}
          </span>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {p.badges.map((b) => (
            <li key={b.id} className={`card flex flex-col items-center p-4 text-center ${b.unlockedAt ? "" : "bg-muted/40 shadow-none"}`}>
              <span className={`grid h-14 w-14 place-items-center rounded-full text-[28px] ${b.unlockedAt ? "bg-primary/10" : "bg-muted opacity-50 grayscale"}`} aria-hidden="true">
                {b.emoji}
              </span>
              <p className={`mt-3 font-serif text-[16px] leading-tight ${b.unlockedAt ? "" : "text-muted-foreground"}`}>{b.name}</p>
              <p className="mt-1 text-[12px] leading-snug text-muted-foreground">{b.description}</p>
              {b.unlockedAt ? (
                <p className="mt-auto pt-3 text-[11.5px] font-medium text-primary tabular">
                  {formatDay(dayKey(b.unlockedAt, user.timeZone), { month: "short", day: "numeric", year: "numeric" })}
                </p>
              ) : b.progress ? (
                <div className="mt-auto w-full pt-3">
                  <div className="bar h-1">
                    <span className="bg-muted-foreground/50" style={{ width: `${(b.progress.value / b.progress.target) * 100}%` }} />
                  </div>
                  <p className="mt-1.5 text-[11.5px] text-muted-foreground tabular">
                    {n(b.progress.value)} / {n(b.progress.target)}
                  </p>
                </div>
              ) : (
                <p className="mt-auto inline-flex items-center gap-1 pt-3 text-[11.5px] text-muted-foreground">
                  <Lock className="h-3 w-3" />
                  Locked
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
