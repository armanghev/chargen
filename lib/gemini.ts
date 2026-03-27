import { GoogleGenerativeAI, type Part } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY ?? '')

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

export async function buildCharacterMetadata(
  description: string
): Promise<CharacterMetadata> {
  const model = genAI.getGenerativeModel({ model: TEXT_MODEL })

  const prompt = `You are a character design assistant. Given a character description, return a JSON object with:
- "name": a fitting character name (first + last or single name)
- "traits": array of 3-5 personality trait words (e.g. "curious", "sarcastic", "loyal")
- "imagePrompt": a detailed image generation prompt (80-120 words) for a portrait of this character, emphasizing face, expression, lighting, art style. Style: digital art portrait, detailed, dramatic lighting, neutral background.

Character description: "${description}"

Respond ONLY with valid JSON, no markdown.`

  const result = await model.generateContent(prompt, { timeout: TEXT_REQUEST_MS })
  const text = result.response.text().trim()

  const json = text.replace(/^```json\n?/, '').replace(/\n?```$/, '')
  return JSON.parse(json) as CharacterMetadata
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
      ? `Using the above ${refs.length === 1 ? 'reference image' : 'reference images'} as guidance for likeness, style, palette, or mood (create an original portrait; do not reproduce third-party IP), generate: ${imagePrompt}`
      : `Generate a portrait image: ${imagePrompt}`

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
  referenceImages?: ReferenceImageInput[]
): Promise<GeneratedCharacter> {
  const metadata = await buildCharacterMetadata(description)
  const { imageBuffer, mimeType } = await generateCharacterImage(
    metadata.imagePrompt,
    modelKey,
    referenceImages
  )
  return {
    imageBuffer,
    mimeType,
    name: metadata.name,
    traits: metadata.traits,
    promptUsed: metadata.imagePrompt,
    modelUsed: MODELS[modelKey],
  }
}

export async function generateCharacterAdvanced(
  imagePrompt: string,
  name: string,
  traits: string[],
  modelKey: ModelKey,
  referenceImages?: ReferenceImageInput[]
): Promise<GeneratedCharacter> {
  const { imageBuffer, mimeType } = await generateCharacterImage(
    imagePrompt,
    modelKey,
    referenceImages
  )
  return {
    imageBuffer,
    mimeType,
    name,
    traits,
    promptUsed: imagePrompt,
    modelUsed: MODELS[modelKey],
  }
}
