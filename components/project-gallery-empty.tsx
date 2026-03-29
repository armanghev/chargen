'use client'

import Link from 'next/link'

export function ProjectGalleryEmpty({ projectId }: { projectId: string }) {
  const href = `/projects/${projectId}/generate`
  return (
    <div className="mx-auto max-w-lg rounded-xl border border-border bg-card/80 px-8 py-14 text-center shadow-sm">
      <h2 className="font-serif text-xl font-semibold text-foreground">
        No images yet
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Generate an image from the project generate page to add it here. Your
        gallery lists everything you create in this project.
      </p>
      <Link
        href={href}
        className="mt-8 inline-flex px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-sm font-medium transition-colors"
      >
        Generate your first image
      </Link>
    </div>
  )
}
