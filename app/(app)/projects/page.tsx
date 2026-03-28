import { Suspense } from 'react'
import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import {
  getCharactersDashboardPage,
  getProjectsByUser,
  listDashboardTraitsForUser,
} from '@/db/queries'
import { CreateProjectModal } from '@/components/create-project-modal'
import { ProjectsEmptyState } from '@/components/projects-empty-state'
import { DashboardCharactersExplorer } from '@/components/dashboard-characters-explorer'
import { GeneratorForm } from '@/components/generator-form'
import { ProjectGenerationProvider } from '@/components/project-generation-context'
import { encodeDashboardCharactersCursor } from '@/lib/dashboard-characters-cursor'
import { parseDashboardTraitParams } from '@/lib/dashboard-search-params'

const PAGE_SIZE = 24

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; trait?: string | string[] }>
}) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const projects = await getProjectsByUser(userId)

  if (projects.length === 0) {
    return (
      <div>
        <div className="flex items-center justify-between mb-2">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Characters</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Create a project first, then generate characters from a workspace
            </p>
          </div>
        </div>
        <ProjectsEmptyState />
      </div>
    )
  }

  const sp = await searchParams
  const q = sp.q ?? ''
  const traitFilters = parseDashboardTraitParams(sp.trait)

  const [rows, traitsForToolbar] = await Promise.all([
    getCharactersDashboardPage(userId, {
      limit: PAGE_SIZE + 1,
      cursor: null,
      searchQuery: q,
      traitFilters,
    }),
    listDashboardTraitsForUser(userId, q),
  ])

  const hasMore = rows.length > PAGE_SIZE
  const slice = hasMore ? rows.slice(0, PAGE_SIZE) : rows
  const last = slice[slice.length - 1]
  const initialNextCursor =
    hasMore && last
      ? encodeDashboardCharactersCursor({
          createdAt: last.createdAt,
          id: last.id,
        })
      : null

  const initialItems = slice.map((c) => ({
    id: c.id,
    projectId: c.projectId,
    name: c.name,
    traits: c.traits,
    imageUrl: c.imageUrl,
    createdAt: c.createdAt.toISOString(),
    isVariant: c.parentCharacterId != null,
  }))

  const defaultProjectId = projects[0]!.id
  const projectPickerOptions = projects.map((p) => ({ id: p.id, name: p.name }))

  const filterKey = `${q}\n${[...traitFilters].sort().join('\n')}`

  return (
    <ProjectGenerationProvider>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between mb-2 shrink-0">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Characters</h1>
            <p className="text-muted-foreground text-sm mt-1">
              All generations across your projects. Generate from here or open
              a project in the sidebar for its full workspace.
            </p>
          </div>
          <CreateProjectModal />
        </div>

        <div className="min-h-0 flex-1 pb-[max(7rem,env(safe-area-inset-bottom))]">
          <Suspense
            fallback={
              <p className="text-sm text-muted-foreground py-8">
                Loading…
              </p>
            }
          >
            <DashboardCharactersExplorer
              key={filterKey}
              initialItems={initialItems}
              initialNextCursor={initialNextCursor}
              pageSize={PAGE_SIZE}
              initialQ={q}
              initialTraitFilters={traitFilters}
              traitsForChips={traitsForToolbar}
              filterIsEmpty={!q.trim() && traitFilters.length === 0}
            />
          </Suspense>
        </div>

        <GeneratorForm
          projectId={defaultProjectId}
          projectOptions={projectPickerOptions}
        />
      </div>
    </ProjectGenerationProvider>
  )
}
