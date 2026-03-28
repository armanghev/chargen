'use client'

import type { ReactNode } from 'react'
import { ProjectsSidebar } from '@/components/projects-sidebar'
import { ProjectsSidebarProvider } from '@/components/projects-sidebar-context'
import type { ProjectsSidebarProject } from '@/components/projects-sidebar'

export function ProjectsLayoutShell({
  projects,
  children,
}: {
  projects: ProjectsSidebarProject[]
  children: ReactNode
}) {
  return (
    <ProjectsSidebarProvider>
      <div className="flex gap-6 items-stretch min-h-[min(100vh,1200px)]">
        <ProjectsSidebar projects={projects} />
        <div className="flex flex-1 min-h-0 min-w-0 flex-col">{children}</div>
      </div>
    </ProjectsSidebarProvider>
  )
}
