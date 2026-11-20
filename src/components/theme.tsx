"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Monitor, Moon, Sun } from "lucide-react";

type Theme = "light" | "dark" | "system";

function apply(theme: Theme) {
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function ThemePicker() {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    let saved: Theme = "system";
    try {
      saved = (localStorage.getItem("folio-theme") as Theme) || "system";
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is browser-only; read after hydration
    setTheme(saved);
  }, []);

  useEffect(() => {
    if (theme !== "system") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  const choose = (t: Theme) => {
    setTheme(t);
    try {
      localStorage.setItem("folio-theme", t);
    } catch {}
    apply(t);
  };

  const options = [
    { value: "light", label: "Light", Icon: Sun },
    { value: "dark", label: "Dark", Icon: Moon },
    { value: "system", label: "System", Icon: Monitor },
  ] as const;

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Theme">
      {options.map(({ value, label, Icon }) => (
        <button key={value} type="button" className="chip gap-2" aria-pressed={theme === value} onClick={() => choose(value)}>
          <Icon className="h-4 w-4" />
          {label}
        </button>
      ))}
    </div>
  );
}

/** Stores the browser's timezone in a cookie so the server can bucket reading days correctly. */
export function TimeZoneSync() {
  const router = useRouter();
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const current = document.cookie.match(/(?:^|; )folio_tz=([^;]*)/)?.[1];
    if (tz && decodeURIComponent(current ?? "") !== tz) {
      document.cookie = `folio_tz=${encodeURIComponent(tz)}; path=/; max-age=${60 * 60 * 24 * 400}; samesite=lax`;
      router.refresh();
    }
  }, [router]);
  return null;
}
