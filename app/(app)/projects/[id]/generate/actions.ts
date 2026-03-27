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
import { revalidatePath } from 'next/cache'

export type { ModelKey } from '@/lib/gemini'

export type GenerateResult = {
  imageUrl: string
  imageBase64: string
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

  return {
    imageUrl: `data:${result.mimeType};base64,${result.imageBuffer.toString('base64')}`,
    imageBase64: result.imageBuffer.toString('base64'),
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

  return {
    imageUrl: `data:${result.mimeType};base64,${result.imageBuffer.toString('base64')}`,
    imageBase64: result.imageBuffer.toString('base64'),
    mimeType: result.mimeType,
    name: result.name,
    traits: result.traits,
    promptUsed: result.promptUsed,
    modelUsed: result.modelUsed,
  }
}

export async function saveCharacterAction(
  projectId: string,
  data: Omit<GenerateResult, 'imageUrl'>
): Promise<{ id: string }> {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const project = await getProjectById(projectId, userId)
  if (!project) throw new Error('Project not found')

  const ext = data.mimeType.split('/')[1] ?? 'png'
  const r2Key = `characters/${userId}/${projectId}/${Date.now()}.${ext}`
  const imageBuffer = Buffer.from(data.imageBase64, 'base64')

  const imageUrl = await uploadToR2(r2Key, imageBuffer, data.mimeType)

  const character = await createCharacter({
    projectId,
    userId,
    name: data.name,
    traits: data.traits,
    promptUsed: data.promptUsed,
    modelUsed: data.modelUsed,
    imageUrl,
    r2Key,
  })

  revalidatePath(`/projects/${projectId}`)
  return { id: character.id }
}
