/**
 * Single source of truth for generation style presets (prompts + UI metadata).
 * Keys are stored on `characters.style_key`.
 */

export const STYLE_PRESETS = [
  {
    id: 'digital',
    label: 'Digital',
    description: 'Polished digital portrait',
    previewSrc: '/generation-styles/digital.png',
    metadataStyleInstruction:
      'Style: digital art portrait, detailed, dramatic lighting, neutral background. Emphasize realistic skin and fabric, cinematic rim light.',
    imagePromptAffix:
      'Rendering: high-quality digital painting portrait, detailed, dramatic cinematic lighting, neutral or softly blurred background.',
  },
  {
    id: 'anime',
    label: 'Anime',
    description: 'Cel-shaded anime look',
    previewSrc: '/generation-styles/anime.png',
    metadataStyleInstruction:
      'Style: anime / cel-shaded illustration, clean line art, expressive eyes, vibrant but balanced colors, soft cel shading, studio anime portrait framing.',
    imagePromptAffix:
      'Rendering: anime cel-shaded character portrait, clean lines, expressive features, soft gradient shading, neutral background.',
  },
  {
    id: 'watercolor',
    label: 'Watercolor',
    description: 'Soft washes and paper texture',
    previewSrc: '/generation-styles/watercolor.png',
    metadataStyleInstruction:
      'Style: watercolor painting portrait, soft bleeding edges, visible paper grain, luminous washes, gentle contrast, artistic and painterly.',
    imagePromptAffix:
      'Rendering: watercolor portrait, soft washes, subtle paper texture, delicate color blending, light-filled atmosphere.',
  },
  {
    id: 'oil_painting',
    label: 'Oil painting',
    description: 'Classical impasto portrait',
    previewSrc: '/generation-styles/oil.png',
    metadataStyleInstruction:
      'Style: classical oil painting portrait, visible brushstrokes, rich impasto, warm chiaroscuro, museum-quality head-and-shoulders composition.',
    imagePromptAffix:
      'Rendering: oil on canvas portrait, textured brushwork, classical lighting, rich tonal depth, painterly finish.',
  },
  {
    id: 'pixel_art',
    label: 'Pixel art',
    description: 'Retro low-res sprite aesthetic',
    previewSrc: '/generation-styles/pixel.png',
    metadataStyleInstruction:
      'Style: pixel art portrait, limited color palette, crisp pixel clusters, dithering where appropriate, retro game character bust portrait, readable silhouette.',
    imagePromptAffix:
      'Rendering: pixel art character portrait, intentional pixel clusters, limited palette, sharp edges, retro 16-bit inspired look.',
  },
  {
    id: 'pencil_sketch',
    label: 'Pencil sketch',
    description: 'Graphite line and tone',
    previewSrc: '/generation-styles/pencil.png',
    metadataStyleInstruction:
      'Style: graphite pencil sketch portrait, expressive hatching and cross-hatching, tonal range from light gray to deep black, paper white highlights, artistic study.',
    imagePromptAffix:
      'Rendering: pencil sketch portrait, graphite shading, fine line work, paper texture, monochrome.',
  },
] as const

export type StyleKey = (typeof STYLE_PRESETS)[number]['id']

export type CharacterStylePreset = (typeof STYLE_PRESETS)[number]

const PRESET_BY_ID: Record<StyleKey, CharacterStylePreset> = Object.fromEntries(
  STYLE_PRESETS.map((p) => [p.id, p])
) as Record<StyleKey, CharacterStylePreset>

export const DEFAULT_STYLE_KEY: StyleKey = 'digital'

export const STYLE_KEYS = STYLE_PRESETS.map((p) => p.id) as StyleKey[]

export function isValidStyleKey(key: string): key is StyleKey {
  return key in PRESET_BY_ID
}

export function getStylePreset(key: StyleKey): CharacterStylePreset {
  return PRESET_BY_ID[key]
}

/** Server-side: reject invalid keys from client/API. */
export function parseStyleKey(key: string | undefined | null): StyleKey {
  if (key != null && key !== '' && isValidStyleKey(key)) return key
  return DEFAULT_STYLE_KEY
}

/** Strict resolution for server actions: empty → default; unknown → throws. */
export function resolveStyleKey(raw: string | undefined): StyleKey {
  if (raw == null || raw === '') return DEFAULT_STYLE_KEY
  if (!isValidStyleKey(raw)) {
    throw new Error('Invalid generation style')
  }
  return raw
}

/**
 * Joins base prompt (from user or metadata LLM) with the style affix for the image model.
 * Stored as `promptUsed` so the full generation intent is preserved.
 */
export function mergeImagePromptWithStyle(
  baseImagePrompt: string,
  styleKey: StyleKey
): string {
  const affix = getStylePreset(styleKey).imagePromptAffix.trim()
  const base = baseImagePrompt.trim()
  if (!affix) return base
  if (!base) return affix
  return `${base}\n\n${affix}`
}

/** Appends freeform style direction for image generation (variants + main generator custom tab). */
export function mergeCustomStyleImagePrompt(
  baseImagePrompt: string,
  customStylePrompt: string
): string {
  const t = customStylePrompt.trim()
  if (!t) return baseImagePrompt.trim()
  return `${baseImagePrompt.trim()}\n\nRendering style: ${t}`
}

/** How variant generation applies output style (same/preset = preset affix; custom = freeform text). */
export type VariantStyleMergeInput =
  | { mode: 'same' | 'preset'; styleKey: StyleKey }
  | { mode: 'custom'; customStylePrompt: string }

export function mergeVariantFinalImagePrompt(
  baseImagePrompt: string,
  variant: VariantStyleMergeInput
): string {
  if (variant.mode === 'custom') {
    return mergeCustomStyleImagePrompt(baseImagePrompt, variant.customStylePrompt)
  }
  return mergeImagePromptWithStyle(baseImagePrompt, variant.styleKey)
}

/** Main generator: preset grid vs custom style text. */
export type GenerationStyleInput =
  | { mode: 'preset'; styleKey: StyleKey }
  | { mode: 'custom'; customStylePrompt: string }

export function mergeGenerationFinalImagePrompt(
  baseImagePrompt: string,
  style: GenerationStyleInput
): string {
  if (style.mode === 'custom') {
    return mergeCustomStyleImagePrompt(baseImagePrompt, style.customStylePrompt)
  }
  return mergeImagePromptWithStyle(baseImagePrompt, style.styleKey)
}
