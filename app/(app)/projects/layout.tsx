import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { getProjectsByUser } from '@/db/queries'
import { ProjectsSidebar } from '@/components/projects-sidebar'

export default async function ProjectsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const projects = await getProjectsByUser(userId)

  return (
    <div className="flex gap-6 items-stretch min-h-[min(100vh,1200px)]">
      <ProjectsSidebar projects={projects} />
      <div className="flex flex-1 min-h-0 min-w-0 flex-col">{children}</div>
    </div>
  )
}
