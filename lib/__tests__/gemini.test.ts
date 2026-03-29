import { describe, it, expect } from 'vitest'
import {
  aspectRatioSupportedForModel,
  buildCharacterMetadata,
  enhanceImageGenerationPrompt,
  generateCharacterImage,
  listAspectRatiosForModel,
  parseAspectRatioId,
  parseLlmJson,
} from '../gemini'

const hasGemini = !!process.env.GEMINI_API_KEY

describe('aspect ratio helpers', () => {
  it('rejects unknown aspect ratio id', () => {
    expect(() => parseAspectRatioId('99:1')).toThrow(/Unsupported aspect ratio/)
    expect(() => parseAspectRatioId('')).toThrow(/Unsupported aspect ratio/)
  })

  it('parses known ids', () => {
    expect(parseAspectRatioId(' 16:9 ')).toBe('16:9')
  })

  it('flash supports wide ratios; standard may exclude ultrawide', () => {
    expect(aspectRatioSupportedForModel('flash', '1:1')).toBe(true)
    expect(aspectRatioSupportedForModel('flash', '16:9')).toBe(true)
    expect(aspectRatioSupportedForModel('flash', '21:9')).toBe(true)
    expect(aspectRatioSupportedForModel('standard', '1:1')).toBe(true)
    expect(aspectRatioSupportedForModel('standard', '21:9')).toBe(false)
    expect(aspectRatioSupportedForModel('pro', '3:4')).toBe(true)
  })

  it('listAspectRatiosForModel filters to supported set', () => {
    const std = listAspectRatiosForModel('standard')
    expect(std).toContain('1:1')
    expect(std).not.toContain('21:9')
    expect(listAspectRatiosForModel('flash').length).toBeGreaterThan(std.length)
  })
})

describe('parseLlmJson', () => {
  it('repairs literal newlines inside JSON string values (Gemini sometimes emits these)', () => {
    // Unescaped newline inside "imagePrompt" — JSON.parse throws Bad control character
    const broken = `{"name":"x","traits":[],"imagePrompt":"first line
second line"}`
    expect(() => JSON.parse(broken)).toThrow()
    const parsed = parseLlmJson<{ name: string; traits: string[]; imagePrompt: string }>(
      broken
    )
    expect(parsed.name).toBe('x')
    expect(parsed.imagePrompt).toContain('first line')
    expect(parsed.imagePrompt).toContain('second line')
  })
})

describe('enhanceImageGenerationPrompt', () => {
  it('rejects empty and oversize input without calling the API', async () => {
    await expect(enhanceImageGenerationPrompt('')).rejects.toThrow(/empty/i)
    await expect(enhanceImageGenerationPrompt('   ')).rejects.toThrow(/empty/i)
    await expect(enhanceImageGenerationPrompt('x'.repeat(8001))).rejects.toThrow(/at most/)
  })
})

describe.skipIf(!hasGemini)('buildCharacterMetadata', () => {
  it(
    'returns name and traits from a description (no separate image prompt rewrite)',
    async () => {
      const result = await buildCharacterMetadata(
        'a grumpy old wizard who loves cats',
        'digital'
      )
      expect(result).toHaveProperty('name')
      expect(result).toHaveProperty('traits')
      expect(Array.isArray(result.traits)).toBe(true)
      expect(result.traits.length).toBeGreaterThanOrEqual(3)
      expect(result.traits.length).toBeLessThanOrEqual(5)
      expect(typeof result.name).toBe('string')
      expect(result.name.length).toBeGreaterThan(0)
    },
    15000
  )
})

describe.skipIf(!hasGemini)('generateCharacterImage', () => {
  it(
    'returns image buffer and mime type',
    async () => {
      const result = await generateCharacterImage(
        'A stoic female knight with silver hair and glowing blue eyes, digital art portrait, dramatic lighting',
        'flash'
      )
      expect(result.imageBuffer).toBeInstanceOf(Buffer)
      expect(result.imageBuffer.length).toBeGreaterThan(1000)
      expect(result.mimeType).toMatch(/^image\//)
    },
    60000
  )
})
