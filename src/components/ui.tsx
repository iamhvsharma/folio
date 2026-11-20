"use client";

import { useEffect, useRef, useState } from "react";

/** Small dropdown: closes on outside click, Escape, or picking an item. */
export function Menu({
  button,
  buttonClassName,
  label,
  align = "right",
  width = "w-56",
  children,
}: {
  button: React.ReactNode;
  buttonClassName: string;
  label: string;
  align?: "left" | "right";
  width?: string;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        className={buttonClassName}
        onClick={() => setOpen((o) => !o)}
      >
        {button}
      </button>
      {open && (
        <div role="menu" className={`menu rise top-[calc(100%+6px)] ${width} ${align === "right" ? "right-0" : "left-0"}`}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

/** Native <dialog> as a modal (desktop) / bottom sheet (mobile). */
export function Sheet({
  open,
  onClose,
  labelledBy,
  children,
  className = "md:w-[24rem]",
}: {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={labelledBy}
      // Only user-initiated closes (Esc, backdrop) call onClose; closing via `open=false` doesn't echo back.
      onClose={() => openRef.current && onClose()}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className={`w-full ${className} rounded-2xl border border-border bg-popover p-6 text-popover-foreground shadow-pop`}>
        {children}
      </div>
    </dialog>
  );
}

export function Stars({
  value,
  onChange,
  size = "h-5 w-5",
}: {
  value: number | null;
  onChange?: (v: number | null) => void;
  size?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value ?? 0;
  return (
    <div className="flex items-center gap-1" onMouseLeave={() => setHover(null)} role={onChange ? "radiogroup" : "img"} aria-label={`Rated ${value ?? 0} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const star = (
          <svg viewBox="0 0 24 24" className={`${size} ${n <= shown ? "fill-primary text-primary" : "fill-none text-input"}`} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
            <path d="M12 2.8l2.84 5.76 6.36.92-4.6 4.49 1.08 6.33L12 17.31l-5.68 2.99 1.08-6.33-4.6-4.49 6.36-.92z" />
          </svg>
        );
        return onChange ? (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onMouseEnter={() => setHover(n)}
            onClick={() => onChange(value === n ? null : n)}
          >
            {star}
          </button>
        ) : (
          <span key={n}>{star}</span>
        );
      })}
    </div>
  );
}
