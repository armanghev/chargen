'use server'

import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import {
  generateCharacter,
  generateCharacterAdvanced,
  type ModelKey,
} from '@/lib/gemini'
import { uploadToR2 } from '@/lib/r2'
import { createCharacter, getProjectById } from '@/db/queries'
import { ensureClerkUserInDb } from '@/lib/ensure-clerk-user'
import { revalidatePath } from 'next/cache'

export type { ModelKey } from '@/lib/gemini'

export type GenerateResult = {
  /** Public HTTPS URL (R2); avoids multi-MB data URLs in server-action responses */
  imageUrl: string
  r2Key: string
  mimeType: string
  name: string
  traits: string[]
  promptUsed: string
  modelUsed: string
}

export async function generateSimpleAction(
  projectId: string,
  description: string
): Promise<GenerateResult> {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const project = await getProjectById(projectId, userId)
  if (!project) throw new Error('Project not found')

  const result = await generateCharacter(description, 'flash')

  const ext = result.mimeType.split('/')[1] ?? 'png'
  const r2Key = `characters/${userId}/${projectId}/draft/${Date.now()}.${ext}`
  const imageUrl = await uploadToR2(r2Key, result.imageBuffer, result.mimeType)

  return {
    imageUrl,
    r2Key,
    mimeType: result.mimeType,
    name: result.name,
    traits: result.traits,
    promptUsed: result.promptUsed,
    modelUsed: result.modelUsed,
  }
}

export async function generateAdvancedAction(
  projectId: string,
  imagePrompt: string,
  name: string,
  traitsRaw: string,
  modelKey: ModelKey
): Promise<GenerateResult> {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const project = await getProjectById(projectId, userId)
  if (!project) throw new Error('Project not found')

  const traits = traitsRaw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
  const result = await generateCharacterAdvanced(
    imagePrompt,
    name,
    traits,
    modelKey
  )

  const ext = result.mimeType.split('/')[1] ?? 'png'
  const r2Key = `characters/${userId}/${projectId}/draft/${Date.now()}.${ext}`
  const imageUrl = await uploadToR2(r2Key, result.imageBuffer, result.mimeType)

  return {
    imageUrl,
    r2Key,
    mimeType: result.mimeType,
    name: result.name,
    traits: result.traits,
    promptUsed: result.promptUsed,
    modelUsed: result.modelUsed,
  }
}

export async function saveCharacterAction(
  projectId: string,
  data: GenerateResult
): Promise<{ id: string }> {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const project = await getProjectById(projectId, userId)
  if (!project) throw new Error('Project not found')

  await ensureClerkUserInDb(userId)

  const keyPrefix = `characters/${userId}/${projectId}/`
  if (!data.r2Key.startsWith(keyPrefix)) {
    throw new Error('Invalid image reference')
  }

  const character = await createCharacter({
    projectId,
    userId,
    name: data.name,
    traits: data.traits,
    promptUsed: data.promptUsed,
    modelUsed: data.modelUsed,
    imageUrl: data.imageUrl,
    r2Key: data.r2Key,
  })

  revalidatePath(`/projects/${projectId}`)
  return { id: character.id }
}
