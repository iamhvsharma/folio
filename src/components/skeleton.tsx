export function PageSkeleton() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="h-4 w-40 rounded bg-muted" />
      <div className="mt-3 h-9 w-72 max-w-full rounded bg-muted" />
      <div className="mt-8 grid gap-4 xl:grid-cols-3">
        <div className="h-44 rounded-xl bg-muted xl:col-span-2" />
        <div className="h-44 rounded-xl bg-muted" />
      </div>
      <div className="mt-6 h-64 rounded-xl bg-muted" />
    </div>
  );
}
