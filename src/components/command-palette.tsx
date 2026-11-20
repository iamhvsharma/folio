"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Award,
  ArrowLeftRight,
  BookOpen,
  ChartColumn,
  CornerDownLeft,
  Download,
  Library,
  LoaderCircle,
  MessageSquare,
  Moon,
  NotebookPen,
  Play,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trophy,
  Upload,
  UserPlus,
  Users,
} from "lucide-react";
import { Cover } from "@/components/cover";
import { openFeedback } from "@/components/feedback";
import { api } from "@/lib/client";

const OPEN_EVENT = "folio:command-palette";

/** Opens the palette from anywhere (e.g. a button) without prop drilling. */
export function openCommandPalette() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

type Book = { id: string; title: string; authors: string; coverUrl: string | null; status: "want" | "reading" | "finished" };

type Item = {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon?: React.ReactNode;
  book?: Book;
  keywords?: string;
  run: () => void;
};

/** Subsequence fuzzy match; higher is better, -1 = no match. Rewards prefixes and contiguous runs. */
export function fuzzyScore(text: string, query: string): number {
  const t = text.toLowerCase();
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const direct = t.indexOf(q);
  if (direct !== -1) return 1000 - direct * 2 - (direct > 0 && t[direct - 1] !== " " ? 50 : 0);
  let score = 0;
  let ti = 0;
  let run = 0;
  for (const ch of q) {
    if (ch === " ") continue;
    const found = t.indexOf(ch, ti);
    if (found === -1) return -1;
    run = found === ti ? run + 1 : 0;
    score += 10 + run * 5 - Math.min(found - ti, 10);
    ti = found + 1;
  }
  return score;
}

function toggleDark() {
  const dark = !document.documentElement.classList.contains("dark");
  document.documentElement.classList.toggle("dark", dark);
  try {
    localStorage.setItem("folio-theme", dark ? "dark" : "light");
  } catch {}
}

export function CommandPalette() {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [books, setBooks] = useState<Book[] | null>(null);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);

  const close = () => setOpen(false);

  // ⌘K / Ctrl+K toggles; on /discover the page's own ⌘K (focus search) wins.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "k") return;
      if (window.location.pathname.startsWith("/discover")) return;
      e.preventDefault();
      setOpen((o) => !o);
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  // Sync the native dialog with `open`; fetch the library fresh each time it opens.
  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      inputRef.current?.focus();
      api<{ items: Book[] }>("/api/library")
        .then((r) => setBooks(r.items))
        .catch(() => setBooks([]));
    }
    if (!open && d.open) d.close();
  }, [open]);

  const go = (href: string) => () => {
    close();
    router.push(href);
  };

  const items: Item[] = useMemo(() => {
    if (selectedBook) {
      const b = selectedBook;
      return [
        { id: "open", group: b.title, label: "Open book", icon: <BookOpen className="h-4 w-4" />, run: go(`/books/${b.id}`) },
        ...(b.status !== "finished"
          ? [{ id: "session", group: b.title, label: "Start reading session", icon: <Play className="h-4 w-4" />, run: go(`/session/${b.id}`) }]
          : []),
        { id: "log", group: b.title, label: "Log pages", icon: <NotebookPen className="h-4 w-4" />, run: go(`/books/${b.id}?log=1`) },
      ].filter((i) => fuzzyScore(i.label, query) >= 0);
    }

    const actions: Item[] = [
      { id: "today", group: "Go to", label: "Today", icon: <Sun className="h-4 w-4" />, keywords: "home dashboard", run: go("/") },
      { id: "library", group: "Go to", label: "Library", icon: <Library className="h-4 w-4" />, keywords: "shelves books", run: go("/library") },
      { id: "discover", group: "Go to", label: "Discover", icon: <Search className="h-4 w-4" />, keywords: "find add search", run: go("/discover") },
      { id: "friends", group: "Go to", label: "Friends", icon: <Users className="h-4 w-4" />, keywords: "feed league follow nudge social", run: go("/friends") },
      { id: "stats", group: "Go to", label: "Stats", icon: <ChartColumn className="h-4 w-4" />, keywords: "heatmap insights", run: go("/stats") },
      { id: "wrapped", group: "Go to", label: "Year in review", icon: <Sparkles className="h-4 w-4" />, keywords: "wrapped recap year share", run: go("/wrapped") },
      { id: "achievements", group: "Go to", label: "Achievements", icon: <Award className="h-4 w-4" />, keywords: "badges level xp quests", run: go("/achievements") },
      { id: "challenges", group: "Go to", label: "Challenges", icon: <Trophy className="h-4 w-4" />, keywords: "buddy read friends", run: go("/challenges") },
      { id: "loans", group: "Go to", label: "Loans", icon: <ArrowLeftRight className="h-4 w-4" />, keywords: "lent borrowed", run: go("/loans") },
      { id: "settings", group: "Go to", label: "Settings", icon: <Settings className="h-4 w-4" />, keywords: "goals account preferences", run: go("/settings") },
      {
        id: "theme",
        group: "Actions",
        label: "Toggle dark mode",
        icon: <Moon className="h-4 w-4" />,
        keywords: "theme light dark appearance",
        run: () => {
          toggleDark();
          close();
        },
      },
      { id: "invite", group: "Actions", label: "Invite a friend", hint: "Copy or share your link", icon: <UserPlus className="h-4 w-4" />, keywords: "share invite link join social", run: go("/friends#invite") },
      {
        id: "feedback",
        group: "Actions",
        label: "Send feedback",
        icon: <MessageSquare className="h-4 w-4" />,
        keywords: "bug idea report suggestion",
        run: () => {
          close();
          openFeedback();
        },
      },
      { id: "import", group: "Actions", label: "Import CSV", hint: "Goodreads, StoryGraph", icon: <Upload className="h-4 w-4" />, run: go("/import") },
      {
        id: "export",
        group: "Actions",
        label: "Export library",
        hint: "CSV",
        icon: <Download className="h-4 w-4" />,
        run: () => {
          close();
          window.location.assign("/api/export"); // file download, not a page
        },
      },
    ];

    const bookItems: Item[] = (books ?? []).map((b) => ({
      id: `book-${b.id}`,
      group: "Your books",
      label: b.title,
      hint: b.authors,
      book: b,
      keywords: b.authors,
      run: () => {
        setSelectedBook(b);
        setQuery("");
        setActive(0);
      },
    }));

    const q = query.trim();
    const scored = [...actions, ...bookItems]
      .map((i) => ({ i, s: Math.max(fuzzyScore(i.label, q), fuzzyScore(i.keywords ?? "", q) - 200) }))
      .filter((x) => x.s >= 0);
    // With a query, rank everything together; without one, keep the natural grouping and cap books.
    const list = q
      ? scored.sort((a, b) => b.s - a.s).map((x) => x.i).slice(0, 30)
      : [...actions, ...bookItems.slice(0, 6)];
    if (q.length >= 2) {
      list.push({
        id: "catalog",
        group: "Catalog",
        label: `Search catalog for “${q}”`,
        icon: <Search className="h-4 w-4" />,
        run: go(`/discover?q=${encodeURIComponent(q)}`),
      });
    }
    return list;
    // `go` only closes over router + setters, which are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [books, query, selectedBook]);

  const safeActive = Math.min(active, Math.max(items.length - 1, 0));

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${safeActive}"]`)?.scrollIntoView({ block: "nearest" });
  }, [safeActive]);

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (items.length ? (Math.min(a, items.length - 1) + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (items.length ? (Math.min(a, items.length - 1) - 1 + items.length) % items.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      items[safeActive]?.run();
    } else if (e.key === "Backspace" && !query && selectedBook) {
      e.preventDefault();
      setSelectedBook(null);
      setActive(0);
    }
  }

  const activeId = items[safeActive] ? `${listId}-${items[safeActive].id}` : undefined;

  return (
    <dialog
      ref={dialogRef}
      className="sheet !mt-[12vh] !mb-auto max-md:!mt-auto max-md:!mb-0"
      aria-label="Command palette"
      onClose={() => {
        setOpen(false);
        setQuery("");
        setActive(0);
        setSelectedBook(null);
      }}
      onClick={(e) => e.target === dialogRef.current && close()}
    >
      <div className="w-full overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-pop md:w-[36rem]">
        <div className="flex items-center gap-2 border-b border-border px-4">
          {selectedBook ? (
            <button
              type="button"
              aria-label="Back"
              className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:bg-secondary"
              onClick={() => {
                setSelectedBook(null);
                setActive(0);
                inputRef.current?.focus();
              }}
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          ) : (
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          )}
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={activeId}
            aria-autocomplete="list"
            aria-label="Search commands and books"
            className="h-13 w-full bg-transparent py-4 text-[15px] outline-none placeholder:text-muted-foreground"
            placeholder={selectedBook ? `What do you want to do with “${selectedBook.title}”?` : "Search books, pages and actions…"}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
          />
          <kbd className="hidden shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground sm:inline">Esc</kbd>
        </div>
        <ul ref={listRef} id={listId} role="listbox" aria-label="Results" className="max-h-[min(60vh,420px)] overflow-y-auto p-1.5">
          {items.length === 0 && (
            <li className="px-3 py-8 text-center text-[13.5px] text-muted-foreground" role="presentation">
              {books === null ? <LoaderCircle className="mx-auto h-4 w-4 animate-spin" /> : "Nothing matches."}
            </li>
          )}
          {items.map((item, index) => {
            const header = item.group !== items[index - 1]?.group && !query.trim() ? item.group : null;
            const isActive = index === safeActive;
            return (
              <li key={item.id} role="presentation">
                {header && (
                  <div className="label px-2.5 pb-1 pt-2.5" role="presentation">
                    {header}
                  </div>
                )}
                <div
                  id={`${listId}-${item.id}`}
                  role="option"
                  aria-selected={isActive}
                  data-index={index}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-[14px] ${isActive ? "bg-secondary" : ""}`}
                  onMouseMove={() => index !== safeActive && setActive(index)}
                  onClick={() => item.run()}
                >
                  {item.book ? (
                    <Cover title={item.book.title} authors={item.book.authors} coverUrl={item.book.coverUrl} className="w-6" />
                  ) : (
                    <span className="grid h-6 w-6 shrink-0 place-items-center text-muted-foreground">{item.icon}</span>
                  )}
                  <span className="min-w-0 flex-1 truncate">
                    {item.label}
                    {item.hint && <span className="ml-2 text-[12.5px] text-muted-foreground">{item.hint}</span>}
                  </span>
                  {isActive && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="hidden items-center gap-4 border-t border-border px-4 py-2 text-[11.5px] text-muted-foreground sm:flex">
          <span>
            <kbd className="rounded border border-border bg-muted px-1">↑</kbd> <kbd className="rounded border border-border bg-muted px-1">↓</kbd> move
          </span>
          <span>
            <kbd className="rounded border border-border bg-muted px-1">↵</kbd> select
          </span>
          {selectedBook && (
            <span>
              <kbd className="rounded border border-border bg-muted px-1">⌫</kbd> back
            </span>
          )}
        </div>
      </div>
    </dialog>
  );
}

/** Small icon trigger for the app shell header. */
export function CommandPaletteButton({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={openCommandPalette}
      title="Quick actions (⌘K)"
      aria-label="Open quick actions"
      aria-keyshortcuts="Meta+K Control+K"
      className={`grid h-8 w-8 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground ${className}`}
    >
      <Search className="h-4 w-4" />
    </button>
  );
}
