import { Suspense } from 'react'
import { auth } from '@clerk/nextjs/server'
import { redirect, notFound } from 'next/navigation'
import { getProjectById, getAllCharactersByProject } from '@/db/queries'
import { ProjectCharacterGallery } from '@/components/project-character-gallery'
import { ProjectGalleryEmpty } from '@/components/project-gallery-empty'
import { GeneratorForm } from '@/components/generator-form'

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
    getAllCharactersByProject(id, userId),
  ])

  if (!project) notFound()

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-0">
      <div className="mb-4 shrink-0">
        <h1 className="text-2xl font-bold text-foreground">{project.name}</h1>
        {project.description && (
          <p className="text-muted-foreground text-sm mt-1">{project.description}</p>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pb-[max(6rem,env(safe-area-inset-bottom))]">
        {characters.length === 0 ? (
          <ProjectGalleryEmpty projectId={project.id} />
        ) : (
          <Suspense
            fallback={
              <div className="py-12 text-center text-sm text-muted-foreground">
                Loading gallery…
              </div>
            }
          >
            <ProjectCharacterGallery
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
          </Suspense>
        )}
      </div>

      <GeneratorForm
        projectId={project.id}
        removeBgEnabled={Boolean(process.env.REMOVE_BG_API_KEY)}
      />
    </div>
  )
}
