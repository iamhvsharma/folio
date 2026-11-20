"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Sheet } from "@/components/ui";
import { track } from "@/lib/analytics";
import { api } from "@/lib/client";

const OPEN_EVENT = "folio:feedback";
const MOODS = [
  { value: 1, emoji: "😕", label: "Not great" },
  { value: 2, emoji: "😐", label: "Okay" },
  { value: 3, emoji: "🙂", label: "Good" },
];

/** Opens the feedback dialog from anywhere (sidebar, Settings, command palette). */
export function openFeedback() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function FeedbackButton({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <button type="button" className={className} onClick={openFeedback}>
      {children}
    </button>
  );
}

/** Mounted once in the app shell; listens for openFeedback(). */
export function FeedbackDialog() {
  const [open, setOpen] = useState(false);
  const [mood, setMood] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/feedback", "POST", { message, mood, page: window.location.pathname });
      track("feedback_sent", { mood });
      toast.success("Thank you! We read every note.");
      setOpen(false);
      setMessage("");
      setMood(null);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={() => setOpen(false)} labelledBy="feedback-title" className="md:w-[26rem]">
      <form onSubmit={submit}>
        <h3 id="feedback-title" className="font-serif text-[24px] leading-tight tracking-tight">
          How&apos;s Folio for you?
        </h3>
        <p className="mt-1 text-[13.5px] text-muted-foreground">Ideas, bugs, anything. It goes straight to the people building it.</p>
        <div className="mt-4 flex gap-2" role="radiogroup" aria-label="Mood">
          {MOODS.map((m) => (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={mood === m.value}
              aria-label={m.label}
              title={m.label}
              className={`grid h-11 w-11 place-items-center rounded-full border text-[22px] transition-colors ${
                mood === m.value ? "border-primary bg-primary/10" : "border-input bg-card hover:bg-secondary"
              }`}
              onClick={() => setMood(mood === m.value ? null : m.value)}
            >
              {m.emoji}
            </button>
          ))}
        </div>
        <textarea
          className="input mt-4 h-28 resize-none py-2"
          aria-label="Your feedback"
          placeholder="What's working, what isn't?"
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || !message.trim()}>
            Send
          </button>
        </div>
      </form>
    </Sheet>
  );
}
