import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { getProjectsByUser } from '@/db/queries'
import { ProjectsLayoutShell } from '@/components/projects-layout-shell'

export default async function ProjectsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const projects = await getProjectsByUser(userId)

  return <ProjectsLayoutShell projects={projects}>{children}</ProjectsLayoutShell>
}
