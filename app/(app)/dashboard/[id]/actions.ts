'use server'

import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import {
  aspectRatioSupportedForModel,
  buildCharacterMetadata,
  DEFAULT_ASPECT_RATIO_ID,
  enhanceImageGenerationPrompt,
  generateCharacter,
  generateCharacterAdvanced,
  parseAspectRatioId,
  type GenerationStyleInput,
  type ModelKey,
  type ReferenceImageInput,
} from '@/lib/gemini'
import { DEFAULT_STYLE_KEY, resolveStyleKey } from '@/lib/character-styles'
import { uploadToR2 } from '@/lib/r2'
import { createCharacter, getProjectById } from '@/db/queries'
import { ensureClerkUserInDb } from '@/lib/ensure-clerk-user'
import { revalidatePath } from 'next/cache'

export type { ModelKey, StyleKey, GenerationStyleInput } from '@/lib/gemini'

function toGenerationStyleInput(
  styleMode: 'preset' | 'custom',
  styleKeyRaw?: string,
  customStylePrompt?: string
): GenerationStyleInput {
  if (styleMode === 'custom') {
    const trimmed = (customStylePrompt ?? '').trim()
    if (!trimmed) {
      throw new Error('Custom style prompt is required')
    }
    return { mode: 'custom', customStylePrompt: trimmed }
  }
  return { mode: 'preset', styleKey: resolveStyleKey(styleKeyRaw) }
}

/** Client → server action: optional reference images (base64 without data-URL prefix). */
export type ReferenceImagePayload = {
  mimeType: string
  dataBase64: string
}

const MAX_REFERENCE_IMAGES = 3
/** Per image (decoded). Keep ≤ Next.js serverActions.bodySizeLimit after base64 + JSON. */
const MAX_REFERENCE_BYTES = 2 * 1024 * 1024

const ALLOWED_REFERENCE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/heic',
  'image/heif',
])

function parseReferencePayloads(
  payloads: ReferenceImagePayload[] | undefined
): ReferenceImageInput[] | undefined {
  if (!payloads?.length) return undefined
  if (payloads.length > MAX_REFERENCE_IMAGES) {
    throw new Error(`At most ${MAX_REFERENCE_IMAGES} reference images.`)
  }
  const out: ReferenceImageInput[] = []
  for (const p of payloads) {
    const raw = (p.mimeType ?? '').toLowerCase()
    const mime = raw === 'image/jpg' ? 'image/jpeg' : raw
    if (!ALLOWED_REFERENCE_MIMES.has(mime)) {
      throw new Error(`Unsupported reference image type: ${p.mimeType || 'unknown'}`)
    }
    const buf = Buffer.from(p.dataBase64, 'base64')
    if (!buf.byteLength) {
      throw new Error('Invalid or empty reference image.')
    }
    if (buf.byteLength > MAX_REFERENCE_BYTES) {
      throw new Error('Each reference image must be 2 MB or smaller.')
    }
    out.push({ mimeType: mime, dataBase64: p.dataBase64 })
  }
  return out
}

export type GenerateResult = {
  /** Public HTTPS URL (R2); avoids multi-MB data URLs in server-action responses */
  imageUrl: string
  r2Key: string
  mimeType: string
  name: string
  traits: string[]
  promptUsed: string
  modelUsed: string
  characterId: string
}

/** LLM-expanded prompt; user confirms in the UI before replacing the composer text. */
export async function enhancePromptAction(
  projectId: string,
  prompt: string
): Promise<{ enhanced: string }> {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const project = await getProjectById(projectId, userId)
  if (!project) throw new Error('Project not found')

  const enhanced = await enhanceImageGenerationPrompt(prompt)
  return { enhanced }
}

export async function generateSimpleAction(
  projectId: string,
  description: string,
  referencePayloads?: ReferenceImagePayload[],
  styleMode: 'preset' | 'custom' = 'preset',
  styleKeyRaw?: string,
  customStylePrompt?: string,
  aspectRatioRaw?: string
): Promise<GenerateResult> {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const project = await getProjectById(projectId, userId)
  if (!project) throw new Error('Project not found')

  const aspectRatio = parseAspectRatioId(aspectRatioRaw ?? DEFAULT_ASPECT_RATIO_ID)
  if (!aspectRatioSupportedForModel('flash', aspectRatio)) {
    throw new Error('That aspect ratio is not available for Flash. Pick another ratio.')
  }

  const style = toGenerationStyleInput(styleMode, styleKeyRaw, customStylePrompt)
  const storedStyleKey: string | null =
    styleMode === 'custom' ? null : resolveStyleKey(styleKeyRaw)
  const referenceImages = parseReferencePayloads(referencePayloads)
  const result = await generateCharacter(
    description,
    'flash',
    style,
    referenceImages,
    aspectRatio
  )

  const ext = result.mimeType.split('/')[1] ?? 'png'
  const r2Key = `characters/${userId}/${projectId}/draft/${Date.now()}.${ext}`
  const imageUrl = await uploadToR2(r2Key, result.imageBuffer, result.mimeType)

  await ensureClerkUserInDb(userId)
  const character = await createCharacter({
    projectId,
    userId,
    name: result.name,
    traits: result.traits,
    promptUsed: result.promptUsed,
    modelUsed: result.modelUsed,
    imageUrl,
    r2Key,
    styleKey: storedStyleKey,
  })
  revalidatePath(`/dashboard/${projectId}`)

  return {
    imageUrl,
    r2Key,
    mimeType: result.mimeType,
    name: result.name,
    traits: result.traits,
    promptUsed: result.promptUsed,
    modelUsed: result.modelUsed,
    characterId: character.id,
  }
}

export async function generateAdvancedAction(
  projectId: string,
  imagePrompt: string,
  name: string,
  traitsRaw: string,
  modelKey: ModelKey,
  referencePayloads?: ReferenceImagePayload[],
  styleMode: 'preset' | 'custom' = 'preset',
  styleKeyRaw?: string,
  customStylePrompt?: string,
  aspectRatioRaw?: string
): Promise<GenerateResult> {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const project = await getProjectById(projectId, userId)
  if (!project) throw new Error('Project not found')

  const aspectRatio = parseAspectRatioId(aspectRatioRaw ?? DEFAULT_ASPECT_RATIO_ID)
  if (!aspectRatioSupportedForModel(modelKey, aspectRatio)) {
    throw new Error(
      'That aspect ratio is not available for the selected model. Pick another ratio or switch model.'
    )
  }

  const style = toGenerationStyleInput(styleMode, styleKeyRaw, customStylePrompt)
  const storedStyleKey: string | null =
    styleMode === 'custom' ? null : resolveStyleKey(styleKeyRaw)
  const traits = traitsRaw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
  const referenceImages = parseReferencePayloads(referencePayloads)

  let finalName = name.trim()
  let finalTraits = traits
  if (!finalName) {
    const styleKeyForMeta =
      style.mode === 'preset' ? resolveStyleKey(styleKeyRaw) : DEFAULT_STYLE_KEY
    const metaDescription =
      finalTraits.length > 0
        ? `${imagePrompt.trim()}\n\nTraits to reflect: ${finalTraits.join(', ')}.`
        : imagePrompt.trim()
    const metadata = await buildCharacterMetadata(metaDescription, styleKeyForMeta)
    finalName = metadata.name
    if (finalTraits.length === 0) {
      finalTraits = metadata.traits
    }
  }

  const result = await generateCharacterAdvanced(
    imagePrompt,
    finalName,
    finalTraits,
    modelKey,
    style,
    referenceImages,
    aspectRatio
  )

  const ext = result.mimeType.split('/')[1] ?? 'png'
  const r2Key = `characters/${userId}/${projectId}/draft/${Date.now()}.${ext}`
  const imageUrl = await uploadToR2(r2Key, result.imageBuffer, result.mimeType)

  await ensureClerkUserInDb(userId)
  const character = await createCharacter({
    projectId,
    userId,
    name: result.name,
    traits: result.traits,
    promptUsed: result.promptUsed,
    modelUsed: result.modelUsed,
    imageUrl,
    r2Key,
    styleKey: storedStyleKey,
  })
  revalidatePath(`/dashboard/${projectId}`)

  return {
    imageUrl,
    r2Key,
    mimeType: result.mimeType,
    name: result.name,
    traits: result.traits,
    promptUsed: result.promptUsed,
    modelUsed: result.modelUsed,
    characterId: character.id,
  }
}
