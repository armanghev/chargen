/** Skeleton tile shown in the grid while a character is being generated. */
export function GeneratingCharacterCard() {
  return (
    <div
      id="gallery-generating-slot"
      className="block scroll-mt-[max(5rem,env(safe-area-inset-top))] overflow-hidden rounded-xl border border-border bg-card"
      aria-busy
      aria-label="Generating character"
    >
      <div className="relative aspect-square overflow-hidden bg-muted">
        <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-muted via-muted/70 to-muted" />
        <span className="absolute bottom-2 left-2 z-10 rounded-md bg-black/55 px-2 py-0.5 text-[10px] font-medium text-amber-100/95">
          Generating…
        </span>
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
  )
}
