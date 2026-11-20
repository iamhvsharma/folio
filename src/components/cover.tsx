"use client";

import { useState } from "react";
import { titleHue } from "@/lib/stats";

/** Book cover: a generated typographic face, with the Open Library image on top when it loads. */
export function Cover({
  title,
  authors,
  coverUrl,
  className = "",
}: {
  title: string;
  authors: string;
  coverUrl: string | null;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`cover ${className}`} style={{ "--h": titleHue(title) } as React.CSSProperties}>
      <div className="cover-face" aria-hidden="true">
        <b>{title}</b>
        <i>{authors.split(",")[0]}</i>
      </div>
      {coverUrl && !failed && (
        // eslint-disable-next-line @next/next/no-img-element -- remote covers; next/image adds nothing for 1 small img
        <img src={coverUrl} alt={`Cover of ${title}`} loading="lazy" onError={() => setFailed(true)} />
      )}
    </div>
  );
}
