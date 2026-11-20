"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Sheet } from "@/components/ui";
import { api } from "@/lib/client";
import { addDays } from "@/lib/stats";

type Kind = "minutes" | "pages" | "books" | "book";
const KINDS: { id: Kind; label: string; hint: string; preset: number }[] = [
  { id: "minutes", label: "Minutes", hint: "Total minutes read", preset: 600 },
  { id: "pages", label: "Pages", hint: "Total pages read", preset: 1000 },
  { id: "books", label: "Books", hint: "Books finished", preset: 3 },
  { id: "book", label: "Same book", hint: "A buddy read", preset: 0 },
];

export function NewChallenge({ books, today }: { books: { id: string; title: string; authors: string }[]; today: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Kind>("minutes");
  const [target, setTarget] = useState("600");
  const [bookId, setBookId] = useState(books[0]?.id ?? "");
  const [startsOn, setStartsOn] = useState(today);
  const [endsOn, setEndsOn] = useState(addDays(today, 30));
  const [busy, setBusy] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { id } = await api<{ id: string }>("/api/challenges", "POST", {
        name,
        kind,
        target: kind === "book" ? null : Number(target),
        userBookId: kind === "book" ? bookId : null,
        startsOn,
        endsOn,
      });
      toast.success("Challenge created. Invite your friends!");
      setOpen(false);
      router.push(`/challenges/${id}`);
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        New challenge
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} labelledBy="new-challenge-title" className="md:w-[30rem]">
        <form onSubmit={create}>
          <h3 id="new-challenge-title" className="font-serif text-[24px] tracking-tight">
            Start a challenge
          </h3>
          <label className="mt-4 block text-[13px] text-muted-foreground">
            Name
            <input className="input mt-1.5 h-10" required maxLength={60} placeholder="e.g. December reading sprint" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </label>
          <p className="mt-4 text-[13px] text-muted-foreground">Goal</p>
          <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Challenge type">
            {KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                role="radio"
                aria-checked={kind === k.id}
                className="chip h-auto flex-col items-start rounded-lg px-3 py-2 text-left"
                onClick={() => {
                  setKind(k.id);
                  if (k.preset) setTarget(String(k.preset));
                }}
              >
                <span className="text-[13px] font-medium">{k.label}</span>
                <span className="text-[11px] font-normal text-muted-foreground">{k.hint}</span>
              </button>
            ))}
          </div>
          {kind === "book" ? (
            books.length ? (
              <label className="mt-4 block text-[13px] text-muted-foreground">
                Book everyone reads
                <select className="input mt-1.5 h-10" value={bookId} onChange={(e) => setBookId(e.target.value)} required>
                  {books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} — {b.authors.split(",")[0]}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="mt-4 rounded-lg bg-muted p-3 text-[13px] text-muted-foreground">Add the book to your library first, then start the buddy read.</p>
            )
          ) : (
            <label className="mt-4 block text-[13px] text-muted-foreground">
              Target ({kind === "minutes" ? "minutes" : kind === "pages" ? "pages" : "books"} each)
              <input className="input mt-1.5 h-10 tabular" type="number" min={1} required value={target} onChange={(e) => setTarget(e.target.value)} />
            </label>
          )}
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="block text-[13px] text-muted-foreground">
              Starts
              <input className="input mt-1.5 h-10" type="date" required value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
            </label>
            <label className="block text-[13px] text-muted-foreground">
              Ends
              <input className="input mt-1.5 h-10" type="date" required min={startsOn} value={endsOn} onChange={(e) => setEndsOn(e.target.value)} />
            </label>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy || (kind === "book" && !books.length)}>
              Create
            </button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
