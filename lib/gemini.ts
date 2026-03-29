import { GoogleGenerativeAI, type Part } from '@google/generative-ai'
import {
  getStylePreset,
  mergeGenerationFinalImagePrompt,
  mergeVariantFinalImagePrompt,
  DEFAULT_STYLE_KEY,
  type GenerationStyleInput,
  type StyleKey,
  type VariantStyleMergeInput,
} from '@/lib/character-styles'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY ?? '')

export type {
  StyleKey,
  VariantStyleMergeInput,
  GenerationStyleInput,
} from '@/lib/character-styles'

/** Image models can be slow; still bounded so the UI does not hang forever */
const TEXT_REQUEST_MS = 90_000
const IMAGE_REQUEST_MS = 180_000

export type CharacterMetadata = {
  name: string
  traits: string[]
  imagePrompt: string
}

export type GeneratedCharacter = {
  imageBuffer: Buffer
  mimeType: string
  name: string
  traits: string[]
  promptUsed: string
  modelUsed: string
}

export const MODELS = {
  flash: 'gemini-2.5-flash-image',
  standard: 'imagen-4.0-generate-001',
  pro: 'gemini-3-pro-image-preview',
} as const

export type ModelKey = keyof typeof MODELS

/** User-facing names; keep aligned with MODEL_OPTIONS in generator-form / character-variant-form */
export const MODEL_LABELS: Record<ModelKey, string> = {
  flash: 'Flash',
  standard: 'Standard',
  pro: 'Pro',
}

const MODEL_ID_TO_LABEL: Record<string, string> = Object.fromEntries(
  (Object.keys(MODELS) as ModelKey[]).map((k) => [MODELS[k], MODEL_LABELS[k]])
)

/** Maps stored API model IDs to short display names; unknown IDs pass through. */
export function formatModelUsedForDisplay(modelUsed: string): string {
  return MODEL_ID_TO_LABEL[modelUsed] ?? modelUsed
}

/** Inline image sent with a generation request (base64, no data-URL prefix). */
export type ReferenceImageInput = {
  mimeType: string
  dataBase64: string
}

const REFERENCE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/heic',
  'image/heif',
])

/** Gemini image models that accept reference images alongside text (not Imagen). */
export function modelSupportsReferenceImages(modelKey: ModelKey): boolean {
  return modelKey === 'flash' || modelKey === 'pro'
}

const TEXT_MODEL = 'gemini-2.5-flash'

/**
 * Gemini sometimes returns JSON with literal newlines / control chars inside string values.
 * JSON.parse rejects those; replacing U+0000–U+001F with spaces fixes the common case.
 */
export function parseLlmJson<T>(raw: string): T {
  const s = raw
    .replace(/^```json\n?/i, '')
    .replace(/\n?```$/i, '')
    .trim()
    .replace(/\uFEFF/g, '')
  try {
    return JSON.parse(s) as T
  } catch (first) {
    const repaired = s.replace(/[\u0000-\u001F]/g, ' ')
    try {
      return JSON.parse(repaired) as T
    } catch {
      const msg = first instanceof Error ? first.message : String(first)
      throw new Error(`Model returned invalid JSON (${msg})`)
    }
  }
}

export async function buildCharacterMetadata(
  description: string,
  styleKey: StyleKey
): Promise<CharacterMetadata> {
  const model = genAI.getGenerativeModel({ model: TEXT_MODEL })
  const styleLine = getStylePreset(styleKey).metadataStyleInstruction

  const prompt = `You help label generated images. The user describes what they want pictured — people, creatures, places, objects, scenes, art homages, or anything visual.

Return a JSON object with:
- "name": a short display title (subject name, piece title, or concise label). Match the user's intent.
- "traits": array of 3-5 short tags (mood, palette, era, composition, genre — or personality if it's a character).
- "imagePrompt": a detailed image generation brief (80-120 words): subject, composition, lighting, and art direction. ${styleLine}

User description: "${description}"

Respond ONLY with valid JSON, no markdown.`

  const result = await model.generateContent(prompt, { timeout: TEXT_REQUEST_MS })
  const text = result.response.text().trim()
  return parseLlmJson<CharacterMetadata>(text)
}

export async function generateCharacterImage(
  imagePrompt: string,
  modelKey: ModelKey,
  referenceImages?: ReferenceImageInput[]
): Promise<{ imageBuffer: Buffer; mimeType: string }> {
  const modelId = MODELS[modelKey]
  const refs = referenceImages?.filter((r) => r?.dataBase64) ?? []

  if (refs.length > 0 && !modelSupportsReferenceImages(modelKey)) {
    throw new Error(
      'Reference images work with Flash or Pro. Standard (Imagen) is text-only — pick another model or remove references.'
    )
  }

  if (refs.length > 3) {
    throw new Error('At most 3 reference images are supported.')
  }

  for (const ref of refs) {
    const mime = ref.mimeType.toLowerCase()
    if (!REFERENCE_MIME_TYPES.has(mime)) {
      throw new Error(`Unsupported reference image type: ${ref.mimeType}`)
    }
  }

  const model = genAI.getGenerativeModel({ model: modelId })

  const parts: Part[] = []
  for (const ref of refs) {
    const mime =
      ref.mimeType.toLowerCase() === 'image/jpg'
        ? 'image/jpeg'
        : ref.mimeType.toLowerCase()
    parts.push({
      inlineData: { mimeType: mime, data: ref.dataBase64 },
    })
  }

  const textInstruction =
    refs.length > 0
      ? `Using the above ${refs.length === 1 ? 'reference image' : 'reference images'} as guidance for likeness, style, palette, or mood (create an original image; do not reproduce third-party IP), generate: ${imagePrompt}`
      : `Generate an image: ${imagePrompt}`

  parts.push({ text: textInstruction })

  const result = await model.generateContent(parts, { timeout: IMAGE_REQUEST_MS })

  const response = result.response
  const responseParts = response.candidates?.[0]?.content?.parts ?? []
  const imagePart = responseParts.find((p) =>
    p.inlineData?.mimeType?.startsWith('image/')
  )

  if (!imagePart?.inlineData) {
    throw new Error(`No image returned by model ${modelId}. Check model ID is valid.`)
  }

  const imageBuffer = Buffer.from(imagePart.inlineData.data, 'base64')
  return { imageBuffer, mimeType: imagePart.inlineData.mimeType }
}

export async function generateCharacter(
  description: string,
  modelKey: ModelKey,
  style: GenerationStyleInput,
  referenceImages?: ReferenceImageInput[]
): Promise<GeneratedCharacter> {
  const metadataStyleKey =
    style.mode === 'preset' ? style.styleKey : DEFAULT_STYLE_KEY
  const metadata = await buildCharacterMetadata(description, metadataStyleKey)
  const promptUsed = mergeGenerationFinalImagePrompt(metadata.imagePrompt, style)
  const { imageBuffer, mimeType } = await generateCharacterImage(
    promptUsed,
    modelKey,
    referenceImages
  )
  return {
    imageBuffer,
    mimeType,
    name: metadata.name,
    traits: metadata.traits,
    promptUsed,
    modelUsed: MODELS[modelKey],
  }
}

export async function generateCharacterAdvanced(
  imagePrompt: string,
  name: string,
  traits: string[],
  modelKey: ModelKey,
  style: GenerationStyleInput,
  referenceImages?: ReferenceImageInput[]
): Promise<GeneratedCharacter> {
  const promptUsed = mergeGenerationFinalImagePrompt(imagePrompt, style)
  const { imageBuffer, mimeType } = await generateCharacterImage(
    promptUsed,
    modelKey,
    referenceImages
  )
  return {
    imageBuffer,
    mimeType,
    name,
    traits,
    promptUsed,
    modelUsed: MODELS[modelKey],
  }
}

export type VariantMetadata = {
  name: string
  traits: string[]
  imagePrompt: string
}

/**
 * When the user leaves the variant edit field empty, we still run the text model with this
 * instruction so the image prompt stays well-formed.
 */
export const DEFAULT_VARIANT_EDIT_INSTRUCTION =
  'No specific edits requested. Preserve the same main subject, layout, and key visual relationships as the reference image. Produce a fresh render faithful to the reference unless output style alone should change.'

/** Expands user edit instructions into a full image prompt + labels for a variant based on a reference image. */
export async function buildVariantMetadata(
  baseName: string,
  baseTraits: string[],
  basePromptUsed: string,
  editInstruction: string
): Promise<VariantMetadata> {
  const model = genAI.getGenerativeModel({ model: TEXT_MODEL })

  const prompt = `You assist an image-to-image workflow. The user has an existing generated image (any subject: character, scene, object, etc.) and wants a new variant.

Previous title: "${baseName}"
Previous tags (JSON array): ${JSON.stringify(baseTraits)}
Previous full generation prompt (context): ${JSON.stringify(basePromptUsed)}

User's edit instructions for this variant: ${JSON.stringify(editInstruction)}

Return a JSON object with:
- "name": concise display name for this variant (e.g. previous title plus a short suffix when helpful)
- "traits": array of 3-5 short tags fitting the variant (mood, palette, composition, or character cues if applicable)
- "imagePrompt": one detailed image generation brief (80-140 words) for the EDITED image. Apply the user's edits while keeping the same recognizable subject and structure unless they explicitly ask to change identity, setting, or framing. Match the scope of the original (portrait vs wide scene, etc.) unless the edit says otherwise.

Respond ONLY with valid JSON, no markdown.`

  const result = await model.generateContent(prompt, { timeout: TEXT_REQUEST_MS })
  const text = result.response.text().trim()
  return parseLlmJson<VariantMetadata>(text)
}

/** Image-to-image variant: uses the base image as the sole reference. Requires Flash or Pro. */
export async function generateCharacterVariant(
  baseName: string,
  baseTraits: string[],
  basePromptUsed: string,
  editInstruction: string,
  modelKey: ModelKey,
  baseImage: ReferenceImageInput,
  styleMerge: VariantStyleMergeInput
): Promise<GeneratedCharacter> {
  if (!modelSupportsReferenceImages(modelKey)) {
    throw new Error(
      'Variants need the current image as a reference. Choose Flash or Pro (Standard is text-only).'
    )
  }
  const edit =
    editInstruction.trim() || DEFAULT_VARIANT_EDIT_INSTRUCTION
  const metadata = await buildVariantMetadata(
    baseName,
    baseTraits,
    basePromptUsed,
    edit
  )
  const promptUsed = mergeVariantFinalImagePrompt(metadata.imagePrompt, styleMerge)
  const { imageBuffer, mimeType } = await generateCharacterImage(
    promptUsed,
    modelKey,
    [baseImage]
  )
  return {
    imageBuffer,
    mimeType,
    name: metadata.name,
    traits: metadata.traits,
    promptUsed,
    modelUsed: MODELS[modelKey],
  }
}
