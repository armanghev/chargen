/** Placeholder tiles while the project gallery Suspense boundary resolves. */
export function GalleryLoadingSkeleton() {
  return (
    <div
      className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
      aria-busy
      aria-label="Loading gallery"
    >
      {Array.from({ length: 6 }, (_, i) => (
        <div
          key={i}
          className="block overflow-hidden rounded-xl border border-border bg-card"
        >
          <div className="relative aspect-square overflow-hidden bg-muted">
            <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-muted via-muted/70 to-muted" />
          </div>
          <div className="space-y-2 p-3">
            <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
            <div className="flex flex-wrap gap-1">
              <div className="h-5 w-12 animate-pulse rounded-full bg-muted" />
              <div className="h-5 w-14 animate-pulse rounded-full bg-muted" />
            </div>
            <div className="h-3 w-20 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}
