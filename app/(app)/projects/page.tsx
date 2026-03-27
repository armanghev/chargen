import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { getProjectsByUser } from '@/db/queries'
import { ProjectCard } from '@/components/project-card'
import { CreateProjectModal } from '@/components/create-project-modal'

export default async function ProjectsPage() {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const projects = await getProjectsByUser(userId)

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Projects</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Organize your AI characters by project
          </p>
        </div>
        <CreateProjectModal />
      </div>

      {projects.length === 0 ? (
        <div className="text-center py-24 text-muted-foreground">
          <p className="text-lg mb-2">No projects yet</p>
          <p className="text-sm">Create a project to start generating characters</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((p) => (
            <ProjectCard
              key={p.id}
              id={p.id}
              name={p.name}
              description={p.description}
              characterCount={p.characterCount}
              createdAt={p.createdAt}
            />
          ))}
        </div>
      )}
    </div>
  )
}
