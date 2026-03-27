'use server'

import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { deleteCharacter, getCharacterById, updateCharacterImage } from '@/db/queries'
import { deleteFromR2, uploadToR2 } from '@/lib/r2'
import { removeBackgroundFromBuffer } from '@/lib/remove-bg'

export async function deleteCharacterAction(charId: string, projectId: string) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const deleted = await deleteCharacter(charId, userId)
  if (!deleted) throw new Error('Character not found or unauthorized')

  await deleteFromR2(deleted.r2Key)
  revalidatePath(`/projects/${projectId}`)
}

export async function removeBackgroundAction(charId: string, projectId: string) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const character = await getCharacterById(charId, userId)
  if (!character || character.projectId !== projectId) {
    throw new Error('Character not found')
  }

  const imageRes = await fetch(character.imageUrl, { cache: 'no-store' })
  if (!imageRes.ok) {
    throw new Error('Could not load the character image')
  }

  const imageBuffer = Buffer.from(await imageRes.arrayBuffer())
  const rawType = imageRes.headers.get('content-type') ?? 'image/png'
  const mimeType = rawType.split(';')[0]?.trim() || 'image/png'
  const ext =
    mimeType === 'image/jpeg'
      ? 'jpg'
      : (mimeType.split('/')[1] ?? 'png')

  const pngBuffer = await removeBackgroundFromBuffer(
    imageBuffer,
    `input.${ext}`,
    mimeType
  )

  const oldKey = character.r2Key
  const newKey = `characters/${userId}/${projectId}/nobg/${charId}-${Date.now()}.png`
  const imageUrl = await uploadToR2(newKey, pngBuffer, 'image/png')

  const updated = await updateCharacterImage(charId, userId, imageUrl, newKey)
  if (!updated) throw new Error('Could not update character')

  await deleteFromR2(oldKey)
  revalidatePath(`/projects/${projectId}`)
  revalidatePath(`/projects/${projectId}/characters/${charId}`)

  return { imageUrl }
}
