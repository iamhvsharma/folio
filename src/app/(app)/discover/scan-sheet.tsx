"use client";

import { useEffect, useRef, useState } from "react";
import { CameraOff, LoaderCircle, ScanBarcode, SearchX, X } from "lucide-react";
import { Sheet } from "@/components/ui";
import { api } from "@/lib/client";
import { ResultRow, type Result } from "./result-row";

type Found = { isbn: string; status: "loading" | "found" | "missing"; result?: Result };
type Detector = { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> };

/** Valid ISBN-13 (978/979 prefix + checksum), so a misread barcode never triggers a lookup. */
export function isIsbn13(code: string): boolean {
  if (!/^97[89]\d{10}$/.test(code)) return false;
  const sum = [...code].reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0);
  return sum % 10 === 0;
}

async function createDetector(): Promise<Detector> {
  const Native = (globalThis as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
  if (Native) return new Native({ formats: ["ean_13"] });
  const { BarcodeDetector } = await import("barcode-detector/ponyfill");
  return new BarcodeDetector({ formats: ["ean_13"] }) as unknown as Detector;
}

export function ScanSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const seen = useRef(new Set<string>());
  // Rendered only after a click (never on the server), so navigator is safe here.
  const [camera, setCamera] = useState<"starting" | "on" | "denied" | "unavailable">(() =>
    typeof navigator.mediaDevices?.getUserMedia === "function" ? "starting" : "unavailable",
  );
  const [found, setFound] = useState<Found[]>([]);
  const [manual, setManual] = useState("");

  async function lookup(isbn: string) {
    if (seen.current.has(isbn)) return;
    seen.current.add(isbn);
    setFound((f) => [{ isbn, status: "loading" }, ...f]);
    try {
      const { results } = await api<{ results: Result[] }>(`/api/search?q=${isbn}`);
      setFound((f) => f.map((x) => (x.isbn === isbn ? (results[0] ? { isbn, status: "found", result: { ...results[0], isbn } } : { isbn, status: "missing" }) : x)));
    } catch {
      setFound((f) => f.map((x) => (x.isbn === isbn ? { isbn, status: "missing" } : x)));
    }
  }

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let cancelled = false;

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      } catch (e) {
        return setCamera((e as DOMException).name === "NotAllowedError" ? "denied" : "unavailable");
      }
      if (cancelled) return stream.getTracks().forEach((t) => t.stop());
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play().catch(() => {});
      setCamera("on");
      let detector: Detector;
      try {
        detector = await createDetector();
      } catch {
        return setCamera("unavailable");
      }
      let busy = false;
      timer = setInterval(async () => {
        if (busy || video.readyState < 2) return;
        busy = true;
        try {
          for (const { rawValue } of await detector.detect(video)) {
            if (isIsbn13(rawValue) && !seen.current.has(rawValue)) {
              navigator.vibrate?.(40);
              lookup(rawValue);
            }
          }
        } catch {
          // a single failed frame is fine; keep scanning
        } finally {
          busy = false;
        }
      }, 350);
    })();

    return () => {
      cancelled = true;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [open]);

  function submitManual(e: React.FormEvent) {
    e.preventDefault();
    const isbn = manual.replace(/[\s-]/g, "").toUpperCase();
    if (!/^(\d{9}[\dX]|\d{13})$/.test(isbn)) return;
    setManual("");
    lookup(isbn);
  }

  return (
    <Sheet open={open} onClose={onClose} labelledBy="scan-title" className="md:w-[30rem]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="label">Shelf scan</p>
          <h3 id="scan-title" className="mt-1 font-serif text-[24px] leading-tight tracking-tight">
            Scan the barcodes
          </h3>
          <p className="mt-1 text-[13.5px] text-muted-foreground">Hold each book&apos;s back cover up to the camera. Keep going, we&apos;ll list them all.</p>
        </div>
        <button type="button" className="btn btn-ghost btn-icon -mr-2 shrink-0" aria-label="Close" onClick={onClose}>
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className={`relative mt-4 overflow-hidden rounded-xl bg-black ${camera === "on" || camera === "starting" ? "aspect-[4/3] max-h-[40vh] w-full" : "h-32"}`}>
        <video ref={videoRef} className={`h-full w-full object-cover ${camera === "on" ? "" : "hidden"}`} muted playsInline />
        {camera === "on" && (
          <div className="pointer-events-none absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 rounded-lg border-2 border-white/80 shadow-[0_0_0_9999px_rgb(0_0_0/0.35)]">
            <span className="absolute inset-x-3 top-1/2 h-px bg-primary" />
          </div>
        )}
        {camera !== "on" && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-white">
            {camera === "starting" ? (
              <p className="flex items-center gap-2 text-[13.5px]">
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Starting the camera…
              </p>
            ) : (
              <div>
                <CameraOff className="mx-auto h-7 w-7 opacity-80" />
                <p className="mt-2 text-[13.5px]">
                  {camera === "denied" ? "Camera access is blocked. Allow it in your browser settings, or type the ISBN below." : "No camera here. Type the ISBN from the back cover below."}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <form onSubmit={submitManual} className="mt-3 flex gap-2">
        <input
          className="input tabular"
          inputMode="numeric"
          placeholder="Or type an ISBN, e.g. 9780141439518"
          aria-label="ISBN"
          value={manual}
          onChange={(e) => setManual(e.target.value)}
        />
        <button type="submit" className="btn btn-secondary shrink-0" disabled={!/^[\d\s-]{10,17}[\dXx]?$/.test(manual.trim())}>
          Look up
        </button>
      </form>

      <div className="mt-4 max-h-[38vh] overflow-y-auto">
        {found.length === 0 ? (
          <p className="flex items-center justify-center gap-2 py-4 text-[13px] text-muted-foreground">
            <ScanBarcode className="h-4 w-4" />
            Scanned books show up here.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {found.map((f) =>
              f.status === "found" && f.result ? (
                <ResultRow key={f.isbn} r={f.result} compact />
              ) : (
                <li key={f.isbn} className="flex items-center gap-3 py-3 text-[13.5px] text-muted-foreground">
                  {f.status === "loading" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <SearchX className="h-4 w-4" />}
                  <span className="tabular">{f.isbn}</span>
                  <span>{f.status === "loading" ? "Looking it up…" : "Not found in the catalogs"}</span>
                </li>
              ),
            )}
          </ul>
        )}
      </div>
    </Sheet>
  );
}
