'use client'

import { CreateProjectModal } from '@/components/create-project-modal'

export function ProjectsEmptyState() {
  return (
    <div className="mx-auto max-w-lg rounded-xl border border-border bg-card/80 px-8 py-12 text-center shadow-sm">
      <h2 className="font-serif text-xl font-semibold text-foreground">
        Start with a project
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Projects keep each cast separate—names, prompts, and saved characters stay
        grouped so you can iterate without mixing worlds.
      </p>
      <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
        <CreateProjectModal
          triggerLabel="Create your first project"
          triggerClassName="min-w-[12rem] px-6 py-2.5 text-base"
        />
      </div>
      <p className="mt-6 text-xs text-muted-foreground">
        You can also use <span className="font-medium text-foreground/90">New Project</span>{' '}
        in the header anytime.
      </p>
    </div>
  )
}
