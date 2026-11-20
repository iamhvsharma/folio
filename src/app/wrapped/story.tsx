"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, LoaderCircle, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { Cover } from "@/components/cover";
import { Confetti } from "@/components/finish-moment";
import type { Slide } from "@/lib/wrapped-slides";

type Book = { title: string; authors: string; coverUrl: string | null };

/** Story-style Year in review: tap the right/left half (or use arrow keys) to move, share any slide as an image. */
export function WrappedStory({ slides, covers, topCover }: { slides: Slide[]; covers: Book[]; topCover: Book | null }) {
  const [index, setIndex] = useState(0);
  const [sharing, setSharing] = useState(false);
  const slide = slides[index];
  const last = index === slides.length - 1;

  const go = useCallback((delta: number) => setIndex((i) => Math.min(slides.length - 1, Math.max(0, i + delta))), [slides.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  async function share() {
    setSharing(true);
    try {
      const res = await fetch(`/api/wrapped/card?s=${slide.id}`);
      if (!res.ok) throw new Error("Couldn't make the image");
      const file = new File([await res.blob()], `folio-wrapped-${slide.id}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] }).catch(() => {});
      } else {
        const url = URL.createObjectURL(file);
        const a = Object.assign(document.createElement("a"), { href: url, download: file.name });
        a.click();
        URL.revokeObjectURL(url);
        toast.success("Image downloaded");
      }
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSharing(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-stretch justify-center bg-secondary/40 sm:items-center sm:py-6">
      {last && <Confetti key="confetti" />}
      <div
        className="relative flex w-full flex-col overflow-hidden bg-[linear-gradient(170deg,hsl(var(--primary)/0.16),hsl(var(--background))_55%)] bg-background sm:aspect-[9/16] sm:h-[min(92dvh,860px)] sm:w-auto sm:rounded-2xl sm:border sm:border-border sm:shadow-card"
        aria-roledescription="carousel"
        aria-label="Your year in reading"
      >
        <div className="relative z-20 flex items-center gap-3 px-4 pb-2 pt-[max(16px,env(safe-area-inset-top))]">
          <div className="flex flex-1 gap-1">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Go to slide ${i + 1}`}
                aria-current={i === index ? "step" : undefined}
                className="h-1 flex-1 overflow-hidden rounded-full bg-foreground/15"
              >
                <span className="block h-full rounded-full bg-foreground transition-[width] duration-300" style={{ width: i <= index ? "100%" : "0%" }} />
              </button>
            ))}
          </div>
          <Link href="/stats" aria-label="Close" className="btn btn-ghost btn-icon -mr-2 rounded-full">
            <X className="h-5 w-5" />
          </Link>
        </div>

        {/* Tap zones: left third goes back, the rest goes forward. */}
        <button type="button" aria-label="Previous slide" onClick={() => go(-1)} disabled={index === 0} className="absolute inset-y-0 left-0 z-10 w-1/3 cursor-w-resize disabled:cursor-default" />
        <button type="button" aria-label="Next slide" onClick={() => go(1)} disabled={last} className="absolute inset-y-0 right-0 z-10 w-2/3 cursor-e-resize disabled:cursor-default" />

        <section
          key={slide.id}
          aria-roledescription="slide"
          aria-label={`${index + 1} of ${slides.length}`}
          aria-live="polite"
          className="rise pointer-events-none relative flex flex-1 flex-col justify-center px-7 pb-6 sm:px-10"
        >
          <p className="label text-primary">{slide.kicker}</p>
          <SlideBody slide={slide} covers={covers} topCover={topCover} />
        </section>

        <div className="relative z-20 flex items-center justify-between gap-3 px-5 pb-[max(20px,env(safe-area-inset-bottom))]">
          <button type="button" onClick={share} disabled={sharing} className="btn btn-outline btn-sm rounded-full">
            {sharing ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Share2 className="h-3.5 w-3.5" />}
            Share
          </button>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => go(-1)} disabled={index === 0} aria-label="Previous slide" className="btn btn-ghost btn-icon rounded-full">
              <ChevronLeft className="h-5 w-5" />
            </button>
            {last ? (
              <Link href="/stats" className="btn btn-primary btn-sm rounded-full">
                Done
              </Link>
            ) : (
              <button type="button" onClick={() => go(1)} aria-label="Next slide" className="btn btn-primary btn-icon rounded-full">
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

function SlideBody({ slide, covers, topCover }: { slide: Slide; covers: Book[]; topCover: Book | null }) {
  if (slide.kind === "quote") {
    return (
      <>
        <blockquote className="mt-5 font-serif text-[clamp(22px,6.5vw,30px)] italic leading-snug tracking-tight">“{slide.body}”</blockquote>
        <div className="mt-6 h-[3px] w-14 rounded bg-primary" />
        <p className="mt-4 text-[14px] text-muted-foreground">{slide.caption}</p>
      </>
    );
  }
  if (slide.kind === "summary") {
    return (
      <dl className="mt-5 divide-y divide-border">
        {slide.rows.map((r) => (
          <div key={r.label} className="flex items-baseline justify-between gap-4 py-3">
            <dt className="text-[14px] text-muted-foreground">{r.label}</dt>
            <dd className="truncate text-right font-serif text-[26px] leading-none tabular">{r.value}</dd>
          </div>
        ))}
      </dl>
    );
  }

  const long = slide.big.length > 9;
  return (
    <>
      <p className="mt-4 flex flex-wrap items-baseline gap-x-3">
        <span className={`font-serif leading-[0.95] tracking-tight tabular ${long ? "text-[clamp(34px,10vw,48px)]" : "text-[clamp(72px,24vw,120px)]"}`}>{slide.big}</span>
        {slide.unit && <span className="text-[22px] text-muted-foreground">{slide.unit}</span>}
      </p>
      <p className="mt-4 max-w-[30ch] text-[16px] leading-relaxed text-muted-foreground">{slide.caption}</p>

      {slide.id === "books" && covers.length > 0 && (
        <div className="mt-8 flex -space-x-5" aria-hidden="true">
          {covers.slice(0, 6).map((b, i) => (
            <Cover key={`${b.title}-${i}`} {...b} className="w-[60px] shrink-0 rounded-sm shadow-card ring-2 ring-background" />
          ))}
        </div>
      )}
      {slide.id === "top" && topCover && <Cover {...topCover} className="mt-8 w-[96px] rounded-sm shadow-card" />}
    </>
  );
}
