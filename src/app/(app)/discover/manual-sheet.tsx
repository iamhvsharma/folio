"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { Cover } from "@/components/cover";
import { Sheet } from "@/components/ui";
import { track } from "@/lib/analytics";
import { api } from "@/lib/client";
import { SHELF_LABEL } from "@/lib/shelf";
import type { BookFormat, Shelf } from "@/db/schema";

const FORMATS: { id: BookFormat; label: string }[] = [
  { id: "paper", label: "Paper" },
  { id: "ebook", label: "E-book" },
  { id: "audio", label: "Audiobook" },
];

/** Resize a photo to ≤360px wide JPEG (q 0.8) as a data URL. */
async function toCoverDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 360 / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.8);
}

export function ManualAddSheet({ open, onClose, initialTitle = "" }: { open: boolean; onClose: () => void; initialTitle?: string }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  // <dialog>.showModal() focuses the first control (the cover button); start on the title instead.
  useEffect(() => {
    if (open) requestAnimationFrame(() => titleRef.current?.focus());
  }, [open]);
  const [title, setTitle] = useState(initialTitle);
  const [authors, setAuthors] = useState("");
  const [format, setFormat] = useState<BookFormat>("paper");
  const [length, setLength] = useState("");
  const [year, setYear] = useState("");
  const [shelf, setShelf] = useState<Shelf>("want");
  const [cover, setCover] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function pickCover(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Choose an image file");
    try {
      const url = await toCoverDataUrl(file);
      if (url.length * 0.75 > 250_000) return toast.error("That photo is too detailed. Try a smaller one.");
      setCover(url);
    } catch {
      toast.error("Couldn't read that image");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const n = (v: string) => (v.trim() ? Number(v) : null);
    try {
      const { id } = await api<{ id: string }>("/api/library/manual", "POST", {
        title,
        authors,
        format,
        pageCount: format === "audio" ? null : n(length),
        minutes: format === "audio" ? n(length) : null,
        publishedYear: n(year),
        status: shelf,
        coverUrl: cover,
      });
      track("book_added", { status: shelf, source: "manual" });
      toast.success(`Added to ${SHELF_LABEL[shelf]}`, { description: title });
      onClose();
      router.push(`/books/${id}`);
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} labelledBy="manual-title" className="md:w-[30rem]">
      <form onSubmit={submit}>
        <p className="label">Not in the catalog?</p>
        <h3 id="manual-title" className="mt-1 font-serif text-[24px] leading-tight tracking-tight">
          Add a book by hand
        </h3>

        <div className="mt-4 flex gap-4">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="group relative w-20 shrink-0 self-start"
            aria-label={cover ? "Change cover photo" : "Add a cover photo"}
          >
            {cover ? (
              <Cover title={title || "Untitled"} authors={authors || " "} coverUrl={cover} className="w-20" />
            ) : (
              <span className="grid aspect-[2/3] w-20 place-items-center rounded-[3px] border border-dashed border-input bg-muted text-muted-foreground group-hover:border-primary group-hover:text-primary">
                <span className="flex flex-col items-center gap-1 text-[11px]">
                  <ImagePlus className="h-5 w-5" />
                  Cover
                </span>
              </span>
            )}
          </button>
          {cover && (
            <button type="button" className="btn btn-ghost btn-icon -ml-3 h-7 w-7 self-start" aria-label="Remove cover" onClick={() => setCover(null)}>
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickCover(e.target.files?.[0])} />
          <div className="min-w-0 flex-1 space-y-3">
            <label className="block text-[13px]">
              Title
              <input ref={titleRef} className="input mt-1" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={500} />
            </label>
            <label className="block text-[13px]">
              Author
              <input className="input mt-1" value={authors} onChange={(e) => setAuthors(e.target.value)} required maxLength={500} placeholder="Separate several with commas" />
            </label>
          </div>
        </div>

        <p className="mt-4 text-[13px]">Format</p>
        <div className="tabs mt-1.5" role="tablist" aria-label="Format">
          {FORMATS.map((f) => (
            <button key={f.id} type="button" role="tab" aria-selected={format === f.id} className="tab" onClick={() => setFormat(f.id)}>
              {f.label}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="block text-[13px]">
            {format === "audio" ? "Length (minutes)" : "Pages"}
            <input
              className="input mt-1 tabular"
              type="number"
              inputMode="numeric"
              min={1}
              max={20000}
              value={length}
              onChange={(e) => setLength(e.target.value)}
              required={format === "audio"}
              placeholder={format === "audio" ? "e.g. 540" : "Optional"}
            />
          </label>
          <label className="block text-[13px]">
            Year
            <input className="input mt-1 tabular" type="number" inputMode="numeric" min={-3000} max={3000} value={year} onChange={(e) => setYear(e.target.value)} placeholder="Optional" />
          </label>
        </div>

        <p className="mt-4 text-[13px]">Shelf</p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {(["want", "reading", "finished"] as const).map((s) => (
            <button key={s} type="button" className="chip h-8 px-3 text-[13px]" aria-pressed={shelf === s} onClick={() => setShelf(s)}>
              {SHELF_LABEL[s]}
            </button>
          ))}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || !title.trim() || !authors.trim()}>
            Add book
          </button>
        </div>
      </form>
    </Sheet>
  );
}
