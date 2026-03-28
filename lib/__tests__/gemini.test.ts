import { describe, it, expect } from 'vitest'
import {
  buildCharacterMetadata,
  generateCharacterImage,
  parseLlmJson,
} from '../gemini'

const hasGemini = !!process.env.GEMINI_API_KEY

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

describe.skipIf(!hasGemini)('buildCharacterMetadata', () => {
  it(
    'returns name, traits array, and expanded prompt from a description',
    async () => {
      const result = await buildCharacterMetadata(
        'a grumpy old wizard who loves cats',
        'digital'
      )
      expect(result).toHaveProperty('name')
      expect(result).toHaveProperty('traits')
      expect(result).toHaveProperty('imagePrompt')
      expect(Array.isArray(result.traits)).toBe(true)
      expect(result.traits.length).toBeGreaterThanOrEqual(3)
      expect(result.traits.length).toBeLessThanOrEqual(5)
      expect(typeof result.imagePrompt).toBe('string')
      expect(result.imagePrompt.length).toBeGreaterThan(50)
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
