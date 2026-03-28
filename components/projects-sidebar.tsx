'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronLeft, LayoutGrid } from 'lucide-react'
import {
  activeProjectIdFromPathname,
  isProjectsDashboardPath,
} from '@/lib/projects-path'
import {
  PROJECTS_SIDEBAR_WIDTH_COLLAPSED,
  PROJECTS_SIDEBAR_WIDTH_EXPANDED,
  PROJECTS_SIDEBAR_WIDTH_TRANSITION,
  useProjectsSidebar,
} from '@/components/projects-sidebar-context'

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
  const { collapsed, toggleCollapsed } = useProjectsSidebar()
  const activeProjectId = activeProjectIdFromPathname(pathname)
  const isAllCharactersActive = isProjectsDashboardPath(pathname)

  const widthClass = collapsed
    ? PROJECTS_SIDEBAR_WIDTH_COLLAPSED
    : PROJECTS_SIDEBAR_WIDTH_EXPANDED

  return (
    <aside
      className={`shrink-0 border-r border-border overflow-x-hidden overflow-y-auto max-h-[calc(100vh-5rem)] ${PROJECTS_SIDEBAR_WIDTH_TRANSITION} ${
        collapsed
          ? `px-1.5 py-2 flex flex-col items-center gap-2 ${widthClass}`
          : `pr-4 py-0 ${widthClass}`
      }`}
    >
      <div
        className={`flex w-full ${collapsed ? 'flex-col items-center gap-2' : 'items-center justify-between gap-2 mb-3'}`}
      >
        {!collapsed && (
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Projects
          </p>
        )}
        <button
          type="button"
          onClick={toggleCollapsed}
          className={`rounded-lg border border-border bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground shrink-0 active:scale-[0.97] motion-reduce:active:scale-100 transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            collapsed ? 'p-2' : 'p-1.5'
          }`}
          aria-expanded={!collapsed}
          aria-controls="projects-sidebar-nav"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <ChevronLeft
            className={`size-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              collapsed ? 'rotate-180' : 'rotate-0'
            }`}
            aria-hidden
          />
        </button>
      </div>

      <nav
        id="projects-sidebar-nav"
        className={`flex flex-col gap-1 min-h-0 ${collapsed ? 'items-center w-full overflow-y-auto' : ''}`}
      >
        {collapsed ? (
          <Link
            href="/dashboard"
            title="All characters"
            aria-label="All characters"
            aria-current={isAllCharactersActive ? 'page' : undefined}
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
              isAllCharactersActive
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            <LayoutGrid className="size-4 shrink-0" aria-hidden />
          </Link>
        ) : (
          <Link
            href="/dashboard"
            className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              isAllCharactersActive
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            All characters
          </Link>
        )}

        {projects.map((p) => {
          const active = activeProjectId === p.id
          const initial = (p.name.trim().charAt(0) || '?').toUpperCase()

          if (collapsed) {
            return (
              <Link
                key={p.id}
                href={`/dashboard/${p.id}`}
                title={p.name}
                aria-label={p.name}
                aria-current={active ? 'page' : undefined}
                className={`flex h-9 w-9 items-center justify-center rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted/60 text-foreground hover:bg-muted'
                }`}
              >
                {initial}
              </Link>
            )
          }

          return (
            <Link
              key={p.id}
              href={`/dashboard/${p.id}`}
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
