'use server'

import { auth } from '@clerk/nextjs/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import {
  createProject,
  deleteProject,
  getAllCharactersByProject,
} from '@/db/queries'
import { deleteFromR2 } from '@/lib/r2'
import { ensureClerkUserInDb } from '@/lib/ensure-clerk-user'

export async function createProjectAction(formData: FormData) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const name = formData.get('name') as string
  const description = formData.get('description') as string | undefined

  if (!name?.trim()) throw new Error('Project name is required')

  await ensureClerkUserInDb(userId)
  const row = await createProject(
    userId,
    name.trim(),
    description?.trim() || undefined
  )
  revalidatePath('/dashboard')
  revalidatePath(`/dashboard/${row.id}`)
  return { projectId: row.id }
}

export async function deleteProjectAction(projectId: string) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const chars = await getAllCharactersByProject(projectId, userId)
  await Promise.all(chars.map((c) => deleteFromR2(c.r2Key)))

  await deleteProject(projectId, userId)
  revalidatePath('/dashboard')
}
