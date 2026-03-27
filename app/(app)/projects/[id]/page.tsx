import { auth } from '@clerk/nextjs/server'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { getProjectById, getCharactersByProject } from '@/db/queries'
import { TraitFilter } from '@/components/trait-filter'

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const { id } = await params
  const [project, characters] = await Promise.all([
    getProjectById(id, userId),
    getCharactersByProject(id, userId),
  ])

  if (!project) notFound()

  return (
    <div>
      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
        <Link href="/projects" className="hover:text-foreground transition-colors">
          Projects
        </Link>
        <span>/</span>
        <span className="text-foreground/90">{project.name}</span>
      </div>

      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{project.name}</h1>
          {project.description && (
            <p className="text-muted-foreground text-sm mt-1">{project.description}</p>
          )}
        </div>
        <Link
          href={`/projects/${project.id}/generate`}
          className="px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-sm font-medium transition-colors"
        >
          Generate New
        </Link>
      </div>

      {characters.length === 0 ? (
        <div className="text-center py-24 text-muted-foreground">
          <p className="text-lg mb-2">No characters yet</p>
          <Link
            href={`/projects/${project.id}/generate`}
            className="text-sm text-primary underline underline-offset-2 hover:bg-primary/10 rounded px-1 transition-colors"
          >
            Generate your first character →
          </Link>
        </div>
      ) : (
        <TraitFilter
          characters={characters.map((c) => ({
            id: c.id,
            projectId: project.id,
            name: c.name,
            traits: c.traits,
            imageUrl: c.imageUrl,
            createdAt: c.createdAt,
            isVariant: c.parentCharacterId != null,
          }))}
          projectId={project.id}
        />
      )}
    </div>
  )
}
