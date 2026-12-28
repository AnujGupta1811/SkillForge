// Shown instantly while a dashboard page loads
export default function DashboardLoading() {
  return (
    <div className="flex min-h-screen bg-background" aria-busy="true">
      <div className="hidden w-64 shrink-0 border-r border-border bg-sidebar lg:block" />
      <main className="flex-1 px-4 pb-6 pt-20 sm:px-8 lg:pt-8">
        <p className="sr-only" role="status">Loading…</p>
        <div className="mx-auto flex max-w-5xl flex-col gap-4">
          <div className="h-8 w-48 rounded-md bg-muted motion-safe:animate-pulse" />
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 rounded-xl bg-muted motion-safe:animate-pulse" />
            ))}
          </div>
          <div className="h-64 rounded-xl bg-muted motion-safe:animate-pulse" />
        </div>
      </main>
    </div>
  )
}
