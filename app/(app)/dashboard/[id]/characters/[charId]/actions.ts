'use server'

import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import {
  createCharacter,
  deleteCharacter,
  getCharacterById,
  updateCharacterImage,
} from '@/db/queries'
import { deleteFromR2, uploadToR2 } from '@/lib/r2'
import { removeBackgroundFromBuffer } from '@/lib/remove-bg'
import {
  aspectRatioSupportedForModel,
  DEFAULT_ASPECT_RATIO_ID,
  generateCharacterVariant,
  parseAspectRatioId,
  type ModelKey,
} from '@/lib/gemini'
import {
  resolveStyleKey,
  type VariantStyleMergeInput,
} from '@/lib/character-styles'
import { ensureClerkUserInDb } from '@/lib/ensure-clerk-user'

export type { ModelKey } from '@/lib/gemini'

export type CreateVariantResult = {
  characterId: string
  imageUrl: string
}

/** Deletes the root portrait only (removes the whole family via DB cascade). */
export async function deleteCharacterAction(charId: string, projectId: string) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const character = await getCharacterById(charId, userId)
  if (!character || character.projectId !== projectId) {
    throw new Error('Character not found')
  }
  if (character.parentCharacterId != null) {
    throw new Error('That portrait is a variant. Use delete variant instead.')
  }

  const deleted = await deleteCharacter(charId, userId)
  if (!deleted) throw new Error('Character not found')

  for (const key of deleted.r2Keys) {
    await deleteFromR2(key)
  }
  revalidatePath(`/dashboard/${projectId}`)
}

/** Deletes a single variant (must not be the root portrait). */
export async function deleteVariantCharacterAction(charId: string, projectId: string) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const character = await getCharacterById(charId, userId)
  if (!character || character.projectId !== projectId) {
    throw new Error('Character not found')
  }
  if (character.parentCharacterId == null) {
    throw new Error('That portrait is the root character. Use delete character instead.')
  }

  const deleted = await deleteCharacter(charId, userId)
  if (!deleted) throw new Error('Character not found')

  for (const key of deleted.r2Keys) {
    await deleteFromR2(key)
  }
  revalidatePath(`/dashboard/${projectId}`)
}

const MAX_COMMIT_PNG_BYTES = 12 * 1024 * 1024

/** Runs remove.bg and returns PNG bytes as base64 without persisting. */
export async function previewRemoveBackgroundAction(charId: string, projectId: string) {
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

  return { pngBase64: pngBuffer.toString('base64') }
}

/** Persists a PNG from preview (must be valid PNG from preview step). */
export async function commitRemoveBackgroundAction(
  charId: string,
  projectId: string,
  pngBase64: string
) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const character = await getCharacterById(charId, userId)
  if (!character || character.projectId !== projectId) {
    throw new Error('Character not found')
  }

  let pngBuffer: Buffer
  try {
    pngBuffer = Buffer.from(pngBase64, 'base64')
  } catch {
    throw new Error('Invalid image data')
  }
  if (pngBuffer.length < 8 || pngBuffer.length > MAX_COMMIT_PNG_BYTES) {
    throw new Error('Invalid image data')
  }
  if (
    pngBuffer[0] !== 0x89 ||
    pngBuffer[1] !== 0x50 ||
    pngBuffer[2] !== 0x4e ||
    pngBuffer[3] !== 0x47
  ) {
    throw new Error('Invalid image data')
  }

  const oldKey = character.r2Key
  const newKey = `characters/${userId}/${projectId}/nobg/${charId}-${Date.now()}.png`
  const imageUrl = await uploadToR2(newKey, pngBuffer, 'image/png')

  const updated = await updateCharacterImage(charId, userId, imageUrl, newKey)
  if (!updated) throw new Error('Could not update character')

  await deleteFromR2(oldKey)
  revalidatePath(`/dashboard/${projectId}`)
  revalidatePath(`/dashboard/${projectId}/characters/${charId}`)

  return { imageUrl }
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
  revalidatePath(`/dashboard/${projectId}`)
  revalidatePath(`/dashboard/${projectId}/characters/${charId}`)

  return { imageUrl }
}

export async function createCharacterVariantAction(
  charId: string,
  projectId: string,
  editInstruction: string,
  modelKey: ModelKey,
  styleMode: 'same' | 'preset' | 'custom',
  styleKeyRaw?: string,
  customStylePrompt?: string,
  aspectRatioRaw?: string
): Promise<CreateVariantResult> {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const aspectRatio = parseAspectRatioId(aspectRatioRaw ?? DEFAULT_ASPECT_RATIO_ID)
  if (!aspectRatioSupportedForModel(modelKey, aspectRatio)) {
    throw new Error(
      'That aspect ratio is not available for the selected model. Pick another ratio or switch model.'
    )
  }

  if (styleMode === 'same' && !editInstruction.trim()) {
    throw new Error('Describe the changes you want for this variant')
  }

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
  const normalizedMime =
    mimeType.toLowerCase() === 'image/jpg' ? 'image/jpeg' : mimeType.toLowerCase()

  const dataBase64 = imageBuffer.toString('base64')
  const baseImage = { mimeType: normalizedMime, dataBase64 }

  let styleMerge: VariantStyleMergeInput
  if (styleMode === 'custom') {
    styleMerge = { mode: 'custom', customStylePrompt: customStylePrompt ?? '' }
  } else {
    styleMerge = {
      mode: styleMode,
      styleKey: resolveStyleKey(styleKeyRaw),
    }
  }

  const result = await generateCharacterVariant(
    character.name,
    character.traits as string[],
    character.promptUsed,
    editInstruction,
    modelKey,
    baseImage,
    styleMerge,
    aspectRatio
  )

  const storedStyleKey: string | null =
    styleMode === 'custom' ? null : resolveStyleKey(styleKeyRaw)

  const ext = result.mimeType.split('/')[1] ?? 'png'
  const r2Key = `characters/${userId}/${projectId}/variants/${Date.now()}.${ext}`
  const imageUrl = await uploadToR2(r2Key, result.imageBuffer, result.mimeType)

  await ensureClerkUserInDb(userId)
  const created = await createCharacter({
    projectId,
    userId,
    name: result.name,
    traits: result.traits,
    promptUsed: result.promptUsed,
    modelUsed: result.modelUsed,
    imageUrl,
    r2Key,
    parentCharacterId: charId,
    styleKey: storedStyleKey,
  })

  revalidatePath(`/dashboard/${projectId}`)
  revalidatePath(`/dashboard/${projectId}/characters/${charId}`)
  revalidatePath(`/dashboard/${projectId}/characters/${created.id}`)

  return { characterId: created.id, imageUrl }
}
