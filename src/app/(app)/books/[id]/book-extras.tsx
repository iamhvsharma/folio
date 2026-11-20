"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { ArrowDownLeft, ArrowUpRight, Check, Copy, FolderPlus, Link2, MapPin, Plus, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Menu, Sheet } from "@/components/ui";
import { api } from "@/lib/client";
import { formatDay } from "@/lib/stats";
import type { BookFormat, LoanDirection } from "@/db/schema";

const FORMATS: { id: BookFormat; label: string }[] = [
  { id: "paper", label: "Paper" },
  { id: "ebook", label: "E-book" },
  { id: "audio", label: "Audiobook" },
];

const noop = () => () => {};

function useMutate() {
  const router = useRouter();
  return async (path: string, method: string, data?: unknown, ok?: string) => {
    try {
      const r = await api(path, method, data);
      if (ok) toast.success(ok);
      router.refresh();
      return r;
    } catch (e) {
      toast.error((e as Error).message);
      throw e;
    }
  };
}

export function BookDetails({
  id,
  title,
  format,
  total,
  pageCount,
  owned,
  location,
  shareToken,
  collections,
  memberOf,
  locations,
  targetDate,
  status,
  today,
}: {
  id: string;
  title: string;
  targetDate: string | null;
  status: "want" | "reading" | "finished";
  today: string;
  format: BookFormat;
  total: number | null;
  pageCount: number | null;
  owned: boolean;
  location: string | null;
  shareToken: string | null;
  collections: { id: string; name: string }[];
  memberOf: string[];
  locations: string[];
}) {
  const mutate = useMutate();
  const [place, setPlace] = useState(location ?? "");
  const [length, setLength] = useState(String(total ?? (format === "paper" ? (pageCount ?? "") : "")));
  const [prev, setPrev] = useState({ location, total, format });
  if (prev.location !== location || prev.total !== total || prev.format !== format) {
    setPrev({ location, total, format });
    setPlace(location ?? "");
    setLength(String(total ?? (format === "paper" ? (pageCount ?? "") : "")));
  }
  const [newCollection, setNewCollection] = useState<string | null>(null);

  const saveLength = () => {
    const n = Number(length);
    const current = total ?? (format === "paper" ? pageCount : null);
    if (length === "" ? current === null : n === current) return;
    if (length !== "" && (!Number.isInteger(n) || n < 1)) return toast.error("Enter a whole number");
    mutate(`/api/library/${id}`, "PATCH", { total: length === "" ? null : n }).catch(() => {});
  };

  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const shareUrl = shareToken ? `${origin}/s/b/${shareToken}` : null;

  return (
    <div className="flex flex-col gap-5 border-t border-border pt-4 text-[13px]">
      <div>
        <p className="label">Format</p>
        <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Format">
          {FORMATS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={format === f.id}
              className="chip h-8 px-3 text-[12.5px]"
              onClick={() => format !== f.id && mutate(`/api/library/${id}`, "PATCH", { format: f.id }, `Tracking as ${f.label.toLowerCase()}`).catch(() => {})}
            >
              {f.label}
            </button>
          ))}
        </div>
        {format !== "ebook" && (
          <label className="mt-3 flex items-center gap-2 text-muted-foreground">
            {format === "audio" ? "Length (min)" : "Pages"}
            <input
              className="input h-8 w-24 tabular"
              type="number"
              inputMode="numeric"
              min={1}
              value={length}
              onChange={(e) => setLength(e.target.value)}
              onBlur={saveLength}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            />
          </label>
        )}
      </div>

      {status !== "finished" && (
        <div>
          <p className="label">Finish by</p>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="date"
              className="input h-8 w-auto"
              min={today}
              defaultValue={targetDate ?? ""}
              key={targetDate ?? "none"}
              aria-label="Finish-by date"
              onChange={(e) => {
                const v = e.target.value;
                if (v && v !== targetDate) mutate(`/api/library/${id}`, "PATCH", { targetDate: v }, "Finish date set").catch(() => {});
              }}
            />
            {targetDate && (
              <button type="button" className="text-[12px] text-muted-foreground hover:text-foreground" onClick={() => mutate(`/api/library/${id}`, "PATCH", { targetDate: null }, "Finish date cleared").catch(() => {})}>
                Clear
              </button>
            )}
          </div>
          <p className="mt-1 text-[11.5px] text-muted-foreground">Today shows how much to read each day to make it.</p>
        </div>
      )}

      <div>
        <p className="label">Where it lives</p>
        <label className="mt-2 flex items-center gap-2">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="sr-only">Shelf or room</span>
          <input
            className="input h-8"
            list="folio-locations"
            placeholder="e.g. Living room, top shelf"
            maxLength={80}
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            onBlur={() => place.trim() !== (location ?? "") && mutate(`/api/library/${id}`, "PATCH", { location: place.trim() || null }, "Saved").catch(() => {})}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          />
          <datalist id="folio-locations">
            {locations.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </label>
        <label className="mt-3 flex cursor-pointer items-start gap-2 text-muted-foreground">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]"
            checked={!owned}
            onChange={(e) => mutate(`/api/library/${id}`, "PATCH", { owned: !e.target.checked }).catch(() => {})}
          />
          <span>Not on my shelves (library book, audiobook…). It still counts toward your goals.</span>
        </label>
      </div>

      <div>
        <p className="label">Collections</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {collections
            .filter((c) => memberOf.includes(c.id))
            .map((c) => (
              <a key={c.id} href={`/library?collection=${c.id}`} className="badge badge-want">
                {c.name}
              </a>
            ))}
          <Menu
            label="Add to collection"
            align="left"
            buttonClassName="badge border border-dashed border-input text-muted-foreground hover:text-foreground"
            button={
              <>
                <FolderPlus className="h-3 w-3" />
                {memberOf.length ? "Edit" : "Add to collection"}
              </>
            }
          >
            {(close) => (
              <>
                {collections.map((c) => {
                  const on = memberOf.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={on}
                      className="menu-item justify-between"
                      onClick={() => {
                        close();
                        mutate(`/api/collections/${c.id}/books`, "PUT", { userBookId: id, member: !on }, on ? `Removed from ${c.name}` : `Added to ${c.name}`).catch(() => {});
                      }}
                    >
                      <span className="truncate">{c.name}</span>
                      {on && <Check className="h-3.5 w-3.5 text-primary" />}
                    </button>
                  );
                })}
                {collections.length > 0 && <div className="my-1 h-px bg-border" />}
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => {
                    close();
                    setNewCollection("");
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  New collection…
                </button>
              </>
            )}
          </Menu>
        </div>
      </div>

      <div>
        <p className="label">Share</p>
        {shareUrl ? (
          <div className="mt-2 space-y-2">
            <div className="flex gap-1.5">
              <input className="input h-8 text-[12px]" readOnly value={shareUrl} aria-label="Share link" onFocus={(e) => e.target.select()} />
              <button
                type="button"
                className="btn btn-outline btn-icon h-8 w-8 shrink-0"
                aria-label="Copy link"
                onClick={() => navigator.clipboard.writeText(shareUrl).then(() => toast.success("Link copied"))}
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
            <button type="button" className="text-[12px] text-muted-foreground underline-offset-2 hover:underline" onClick={() => mutate(`/api/library/${id}`, "PATCH", { shared: false }, "Link turned off").catch(() => {})}>
              Turn off link
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-ghost btn-sm mt-1 -ml-3" onClick={() => mutate(`/api/library/${id}`, "PATCH", { shared: true }, "Share link created").catch(() => {})}>
            <Link2 className="h-3.5 w-3.5" />
            Create a share link
          </button>
        )}
        <p className="mt-1 text-[11.5px] text-muted-foreground">Shows the book, your progress, rating and quotes. Nothing else.</p>
      </div>

      <Sheet open={newCollection !== null} onClose={() => setNewCollection(null)} labelledBy="new-collection-title">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutate("/api/collections", "POST", { name: newCollection, userBookId: id }, `Added “${title}” to ${newCollection}`)
              .then(() => setNewCollection(null))
              .catch(() => {});
          }}
        >
          <h3 id="new-collection-title" className="font-serif text-[22px] tracking-tight">
            New collection
          </h3>
          <input
            className="input mt-4 h-10"
            placeholder="e.g. Book club, Summer 2026"
            maxLength={60}
            required
            autoFocus
            value={newCollection ?? ""}
            onChange={(e) => setNewCollection(e.target.value)}
          />
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setNewCollection(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Create
            </button>
          </div>
        </form>
      </Sheet>
    </div>
  );
}

type Loan = { id: string; direction: LoanDirection; person: string; startedOn: string; dueOn: string | null; returnedOn: string | null };

export function LoansPanel({ userBookId, loans, today }: { userBookId: string; loans: Loan[]; today: string }) {
  const mutate = useMutate();
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState<LoanDirection>("lent");
  const [person, setPerson] = useState("");
  const [due, setDue] = useState("");
  const active = loans.filter((l) => !l.returnedOn);
  const past = loans.filter((l) => l.returnedOn);
  const day = (d: string) => formatDay(d, { month: "short", day: "numeric" });

  return (
    <div className="mt-8">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-serif text-[21px] tracking-tight">Loans</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          Lend or borrow
        </button>
      </div>
      {loans.length === 0 ? (
        <p className="rounded-xl border border-dashed border-input px-4 py-6 text-center text-[13.5px] text-muted-foreground">
          Lent this to a friend, or borrowed it? Keep track here and get a reminder when it&apos;s due.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card text-[13.5px]">
          {[...active, ...past].map((l) => {
            const overdue = !l.returnedOn && l.dueOn && l.dueOn < today;
            return (
              <li key={l.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${l.returnedOn ? "text-muted-foreground" : ""}`}>
                {l.direction === "lent" ? <ArrowUpRight className="h-4 w-4 text-primary" /> : <ArrowDownLeft className="h-4 w-4 text-success" />}
                <span className="min-w-0 flex-1">
                  {l.direction === "lent" ? "Lent to " : "Borrowed from "}
                  <span className="font-medium text-foreground">{l.person}</span>
                  <span className="text-muted-foreground"> · since {day(l.startedOn)}</span>
                </span>
                {l.returnedOn ? (
                  <span className="text-[12px]">Returned {day(l.returnedOn)}</span>
                ) : l.dueOn ? (
                  <span className={`badge ${overdue ? "bg-destructive/12 text-destructive" : "badge-want"}`}>{overdue ? "Overdue · " : "Due "}{day(l.dueOn)}</span>
                ) : null}
                {!l.returnedOn ? (
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => mutate(`/api/loans/${l.id}`, "PATCH", { returned: true }, "Marked as returned").catch(() => {})}>
                    <Undo2 className="h-3.5 w-3.5" />
                    Returned
                  </button>
                ) : (
                  <button type="button" aria-label="Delete loan" className="grid h-7 w-7 place-items-center rounded-md hover:bg-secondary hover:text-destructive" onClick={() => mutate(`/api/loans/${l.id}`, "DELETE").catch(() => {})}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} labelledBy="loan-title">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutate("/api/loans", "POST", { userBookId, direction, person, dueOn: due || null }, direction === "lent" ? `Lent to ${person}` : `Borrowed from ${person}`)
              .then(() => {
                setOpen(false);
                setPerson("");
                setDue("");
              })
              .catch(() => {});
          }}
        >
          <h3 id="loan-title" className="font-serif text-[22px] tracking-tight">
            Track a loan
          </h3>
          <div className="tabs mt-4" role="tablist">
            {(["lent", "borrowed"] as const).map((d) => (
              <button key={d} type="button" role="tab" aria-selected={direction === d} className="tab" onClick={() => setDirection(d)}>
                {d === "lent" ? "I lent it" : "I borrowed it"}
              </button>
            ))}
          </div>
          <label className="mt-4 block text-[13px] text-muted-foreground">
            {direction === "lent" ? "Lent to" : "Borrowed from"}
            <input className="input mt-1.5 h-10" required maxLength={80} placeholder="Name" value={person} onChange={(e) => setPerson(e.target.value)} autoFocus />
          </label>
          <label className="mt-3 block text-[13px] text-muted-foreground">
            Due back (optional)
            <input className="input mt-1.5 h-10" type="date" min={today} value={due} onChange={(e) => setDue(e.target.value)} />
          </label>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save
            </button>
          </div>
        </form>
      </Sheet>
    </div>
  );
}
