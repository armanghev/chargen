'use server'

import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { deleteCharacter } from '@/db/queries'
import { deleteFromR2 } from '@/lib/r2'

export async function deleteCharacterAction(charId: string, projectId: string) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const deleted = await deleteCharacter(charId, userId)
  if (!deleted) throw new Error('Character not found or unauthorized')

  await deleteFromR2(deleted.r2Key)
  revalidatePath(`/projects/${projectId}`)
}
