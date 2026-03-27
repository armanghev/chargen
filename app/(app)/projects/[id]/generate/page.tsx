import { auth } from '@clerk/nextjs/server'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { getProjectById } from '@/db/queries'
import { GeneratorForm } from '@/components/generator-form'

export default async function GeneratePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const { id } = await params
  const project = await getProjectById(id, userId)
  if (!project) notFound()

  return (
    <div>
      <div className="flex items-center gap-2 text-sm text-neutral-500 mb-6">
        <Link href="/projects" className="hover:text-white transition-colors">
          Projects
        </Link>
        <span>/</span>
        <Link
          href={`/projects/${project.id}`}
          className="hover:text-white transition-colors"
        >
          {project.name}
        </Link>
        <span>/</span>
        <span className="text-neutral-300">Generate</span>
      </div>

      <h1 className="text-2xl font-bold text-white mb-8">Generate Character</h1>

      <GeneratorForm
        projectId={project.id}
        removeBgEnabled={Boolean(process.env.REMOVE_BG_API_KEY)}
      />
    </div>
  )
}
