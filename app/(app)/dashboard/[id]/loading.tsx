import { GalleryLoadingSkeleton } from '@/components/gallery-loading-skeleton'

/** Shown while the project dashboard segment resolves (navigation + RSC stream). */
export default function ProjectDashboardLoading() {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-0">
      <div className="mb-4 shrink-0 space-y-2">
        <div className="h-8 w-48 max-w-[min(100%,12rem)] animate-pulse rounded-lg bg-muted" />
        <div className="h-4 w-full max-w-md animate-pulse rounded-md bg-muted/80" />
      </div>
      <div
        id="project-gallery-scroll"
        className="min-h-0 flex-1 overflow-y-auto scroll-pb-[max(7rem,env(safe-area-inset-bottom))] pb-[max(6rem,env(safe-area-inset-bottom))]"
      >
        <GalleryLoadingSkeleton />
      </div>
    </div>
  )
}
