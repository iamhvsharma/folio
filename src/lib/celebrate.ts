import { toast } from "sonner";
import { XP } from "./achievements";
import type { ProgressResult } from "./progress";

/** Toasts for badges, quests and a level-up returned by an API call. Safe to call with null / partial results. */
export function celebrate(p: Partial<ProgressResult> | null | undefined) {
  if (!p) return;
  for (const b of p.newBadges ?? []) toast.success(`${b.emoji} Badge unlocked: ${b.name}`, { description: b.description, duration: 6000 });
  for (const q of p.newQuests ?? []) toast.success(`${q.emoji} Quest complete: ${q.name}`, { description: `+${XP.quest} XP`, duration: 6000 });
  if (p.leveledUp && p.level) toast.success(`Level ${p.level.level}: ${p.level.title}`, { description: "You levelled up. Keep reading!", duration: 6000 });
}
