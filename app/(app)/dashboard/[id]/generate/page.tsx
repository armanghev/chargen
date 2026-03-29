import { auth } from '@clerk/nextjs/server'
import { notFound, permanentRedirect, redirect } from 'next/navigation'
import { getProjectById } from '@/db/queries'

export default async function GenerateRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const { id } = await params
  const project = await getProjectById(id, userId)
  if (!project) notFound()

  permanentRedirect(`/dashboard/${project.id}`)
}
