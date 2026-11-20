import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CalendarDays, ChevronRight } from "lucide-react";
import { Cover } from "@/components/cover";
import { UNIT } from "@/lib/library";
import { getBookDetail, getCollections, getLocations } from "@/lib/queries";
import { SHELF_LABEL } from "@/lib/shelf";
import { dayKey, formatDay, formatMinutes } from "@/lib/stats";
import { getUser } from "@/lib/user";
import { NotesPanel, ProgressCard, RatingPicker, StatusMenu } from "./book-client";
import { BookDetails, LoansPanel } from "./book-extras";

export default function BookPage({ params, searchParams }: PageProps<"/books/[id]">) {
  return (
    <Suspense fallback={<div className="h-[70vh] animate-pulse rounded-xl bg-muted" />}>
      <Book params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Book({ params, searchParams }: Pick<PageProps<"/books/[id]">, "params" | "searchParams">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const user = await getUser();
  const detail = /^[0-9a-f-]{36}$/i.test(id) ? await getBookDetail(user, id) : null;
  if (!detail) notFound();
  const { item: b, sessions, notes, pace } = detail;
  const [allCollections, locations] = await Promise.all([getCollections(user.id), getLocations(user.id)]);
  const unit = UNIT[b.format];
  const range = (a: number, z: number) => (b.format === "paper" ? `pp. ${a}–${z}` : b.format === "ebook" ? `${a}–${z}%` : `${a}–${z} min`);
  const gain = (n: number) => (b.format === "paper" ? `+${n} pp` : b.format === "ebook" ? `+${n}%` : `+${n} min`);
  const totalMinutes = sessions.reduce((s, x) => s + x.minutes, 0);
  const fmtDate = (d: Date) => formatDay(dayKey(d, user.timeZone), { month: "short", day: "numeric", year: "numeric" });

  return (
    <div className="rise">
      <nav className="flex items-center gap-1.5 text-[13px] text-muted-foreground" aria-label="Breadcrumb">
        <Link href="/library" className="hover:text-foreground">
          Library
        </Link>
        <ChevronRight className="h-3 w-3" />
        <Link href={`/library?shelf=${b.status}`} className="hover:text-foreground">
          {SHELF_LABEL[b.status]}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="truncate text-foreground">{b.title}</span>
      </nav>

      <div className="mt-6 grid gap-8 md:grid-cols-[200px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)] xl:gap-12">
        {/* On phones this column dissolves into the grid so the details panel can drop below progress. */}
        <div className="flex flex-col gap-5 max-md:contents">
          <div className="flex items-end gap-5 md:block">
            <Cover title={b.title} authors={b.authors} coverUrl={b.coverUrl} className="w-32 md:w-full" />
            <div className="min-w-0 md:hidden">
              <h1 className="font-serif text-[28px] leading-tight tracking-tight">{b.title}</h1>
              <p className="text-muted-foreground">{b.authors}</p>
            </div>
          </div>
          <StatusMenu id={b.id} status={b.status} title={b.title} />
          <div>
            <p className="label">Your rating</p>
            <div className="mt-1.5">
              <RatingPicker id={b.id} rating={b.rating} />
            </div>
            <p className="mt-1 text-[12px] text-muted-foreground">{b.rating ? "Tap a star to change it." : "Rate it when you're done, or now."}</p>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4 text-[13px] md:grid-cols-1">
            {b.pageCount && (
              <div>
                <dt className="text-muted-foreground">Pages</dt>
                <dd className="tabular">{b.pageCount}</dd>
              </div>
            )}
            {b.publishedYear && (
              <div>
                <dt className="text-muted-foreground">First published</dt>
                <dd>{b.publishedYear}</dd>
              </div>
            )}
            {b.startedAt && (
              <div>
                <dt className="text-muted-foreground">Started</dt>
                <dd className="tabular">{fmtDate(b.startedAt)}</dd>
              </div>
            )}
            {b.finishedAt && (
              <div>
                <dt className="text-muted-foreground">Finished</dt>
                <dd className="tabular">{fmtDate(b.finishedAt)}</dd>
              </div>
            )}
          </dl>
          <div className="max-md:order-last">
          <BookDetails
            id={b.id}
            title={b.title}
            format={b.format}
            total={b.total}
            pageCount={b.pageCount}
            owned={b.owned}
            location={b.location}
            shareToken={b.shareToken}
            collections={allCollections.map((c) => ({ id: c.id, name: c.name }))}
            memberOf={detail.collectionIds}
            locations={locations}
            targetDate={b.targetDate}
            status={b.status}
            today={dayKey(new Date(), user.timeZone)}
          />
          </div>
        </div>

        <div className="min-w-0">
          <div className="hidden md:block">
            <h1 className="font-serif text-[40px] leading-[1.05] tracking-tight">{b.title}</h1>
            <p className="mt-1 text-[16px] text-muted-foreground">{b.authors}</p>
          </div>

          <div className="card mt-0 p-5 md:mt-6 md:p-6">
            <ProgressCard
              id={b.id}
              status={b.status}
              currentPage={b.currentPage}
              total={b.progressTotal}
              format={b.format}
              openLog={sp.log === "1"}
            />
            {b.status === "reading" && (
              <div className="mt-5 flex items-start gap-3 rounded-lg bg-accent px-4 py-3 text-accent-foreground">
                <CalendarDays className="mt-0.5 h-4 w-4 shrink-0" />
                <p className="text-[13.5px]">
                  {pace.finishDay ? (
                    <>
                      <span className="font-medium">At your pace, you&apos;ll finish by {formatDay(pace.finishDay)}.</span>{" "}
                      <span className="opacity-80">
                        Based on about {Math.max(1, Math.round(pace.pagesPerDay))} {unit.plural} a day recently.
                      </span>
                    </>
                  ) : b.progressTotal ? (
                    <span>Log a session or two and Folio will predict your finish date.</span>
                  ) : b.format === "audio" ? (
                    <span>Add the audiobook&apos;s length below and Folio will predict your finish date.</span>
                  ) : (
                    <span>This edition has no page count. Add it below to get a finish date.</span>
                  )}
                </p>
              </div>
            )}
          </div>

          <div className="mt-8 grid gap-8 xl:grid-cols-2">
            <div className="min-w-0">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-serif text-[21px] tracking-tight">Sessions</h2>
                {sessions.length > 0 && (
                  <span className="text-[12.5px] text-muted-foreground tabular">
                    {sessions.length} session{sessions.length === 1 ? "" : "s"} · {formatMinutes(totalMinutes)}
                  </span>
                )}
              </div>
              {sessions.length === 0 ? (
                <p className="rounded-xl border border-dashed border-input px-4 py-6 text-center text-[13.5px] text-muted-foreground">
                  No sessions yet. Start one and it&apos;s logged here.
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-xl border border-border bg-card text-[13.5px]">
                  {sessions.slice(0, 12).map((s) => (
                    <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                      <span className="w-24 shrink-0 text-muted-foreground">{formatDay(dayKey(s.startedAt, user.timeZone))}</span>
                      <span className="flex-1 tabular">{range(s.startPage, s.endPage)}</span>
                      <span className="tabular">{formatMinutes(s.minutes)}</span>
                      <span className="w-16 text-right text-muted-foreground tabular">{gain(Math.max(s.endPage - s.startPage, 0))}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <NotesPanel
              userBookId={b.id}
              currentPage={b.currentPage}
              notes={notes.map((n) => ({ id: n.id, kind: n.kind, body: n.body, page: n.page, date: formatDay(dayKey(n.createdAt, user.timeZone), { month: "short", day: "numeric" }) }))}
            />
          </div>
          <LoansPanel
            userBookId={b.id}
            today={dayKey(new Date(), user.timeZone)}
            loans={detail.loans.map((l) => ({ id: l.id, direction: l.direction, person: l.person, startedOn: l.startedOn, dueOn: l.dueOn, returnedOn: l.returnedOn }))}
          />
        </div>
      </div>
    </div>
  );
}
