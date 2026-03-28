'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { activeProjectIdFromPathname } from '@/lib/projects-path'

export type ProjectsSidebarProject = {
  id: string
  name: string
  description: string | null
  characterCount: number
  createdAt: Date
}

type Props = {
  projects: ProjectsSidebarProject[]
}

export function ProjectsSidebar({ projects }: Props) {
  const pathname = usePathname()
  const activeProjectId = activeProjectIdFromPathname(pathname)
  const isProjectsIndex =
    pathname === '/projects' || pathname === '/projects/'

  return (
    // TODO: narrow viewports — collapsible drawer / sheet so sidebar does not crowd the canvas
    <aside className="w-60 shrink-0 border-r border-border pr-4 overflow-y-auto max-h-[calc(100vh-5rem)]">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
        Projects
      </p>
      <nav className="flex flex-col gap-1">
        <Link
          href="/projects"
          className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            isProjectsIndex
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          All projects
        </Link>
        {projects.map((p) => {
          const active = activeProjectId === p.id
          return (
            <Link
              key={p.id}
              href={`/projects/${p.id}`}
              className={`rounded-lg px-3 py-2 text-left transition-colors ${
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'text-foreground hover:bg-muted'
              }`}
            >
              <div className="text-sm font-medium line-clamp-2">{p.name}</div>
              {p.description && (
                <div
                  className={`text-xs mt-0.5 line-clamp-2 ${
                    active ? 'text-primary-foreground/80' : 'text-muted-foreground'
                  }`}
                >
                  {p.description}
                </div>
              )}
              <div
                className={`text-xs mt-1 ${
                  active ? 'text-primary-foreground/70' : 'text-muted-foreground'
                }`}
              >
                {p.characterCount} character{p.characterCount !== 1 ? 's' : ''}
              </div>
            </Link>
          )
        })}
      </nav>
    </aside>
  )
}
