import { describe, it, expect } from 'vitest'
import {
  DEFAULT_STYLE_KEY,
  mergeGenerationFinalImagePrompt,
  mergeImagePromptWithStyle,
  mergeVariantFinalImagePrompt,
  parseStyleKey,
  isValidStyleKey,
  getStylePreset,
  resolveStyleKey,
} from '../character-styles'

describe('character-styles', () => {
  it('isValidStyleKey accepts known ids', () => {
    expect(isValidStyleKey('digital')).toBe(true)
    expect(isValidStyleKey('anime')).toBe(true)
    expect(isValidStyleKey('not-a-style')).toBe(false)
  })

  it('parseStyleKey defaults for empty or unknown', () => {
    expect(parseStyleKey(undefined)).toBe(DEFAULT_STYLE_KEY)
    expect(parseStyleKey(null)).toBe(DEFAULT_STYLE_KEY)
    expect(parseStyleKey('')).toBe(DEFAULT_STYLE_KEY)
    expect(parseStyleKey('bogus')).toBe(DEFAULT_STYLE_KEY)
  })

  it('resolveStyleKey defaults empty and accepts known ids', () => {
    expect(resolveStyleKey(undefined)).toBe(DEFAULT_STYLE_KEY)
    expect(resolveStyleKey('')).toBe(DEFAULT_STYLE_KEY)
    expect(resolveStyleKey('anime')).toBe('anime')
  })

  it('resolveStyleKey throws on invalid', () => {
    expect(() => resolveStyleKey('not-real')).toThrow(/Invalid generation style/)
  })

  it('mergeImagePromptWithStyle appends affix', () => {
    const merged = mergeImagePromptWithStyle('Portrait of a knight.', 'digital')
    expect(merged.startsWith('Portrait of a knight.')).toBe(true)
    expect(merged).toContain(getStylePreset('digital').imagePromptAffix)
  })

  it('mergeImagePromptWithStyle handles empty base', () => {
    const merged = mergeImagePromptWithStyle('', 'anime')
    expect(merged).toBe(getStylePreset('anime').imagePromptAffix.trim())
  })

  it('mergeVariantFinalImagePrompt uses preset affix for same/preset', () => {
    const base = 'A knight portrait.'
    const merged = mergeVariantFinalImagePrompt(base, {
      mode: 'preset',
      styleKey: 'digital',
    })
    expect(merged).toContain('A knight portrait.')
    expect(merged).toContain(getStylePreset('digital').imagePromptAffix)
  })

  it('mergeVariantFinalImagePrompt appends custom style text', () => {
    const base = 'A knight portrait.'
    const merged = mergeVariantFinalImagePrompt(base, {
      mode: 'custom',
      customStylePrompt: 'Neon noir, magenta rim light',
    })
    expect(merged).toContain('Rendering style:')
    expect(merged).toContain('Neon noir')
  })

  it('mergeVariantFinalImagePrompt custom empty leaves base only', () => {
    const base = 'A knight portrait.'
    const merged = mergeVariantFinalImagePrompt(base, {
      mode: 'custom',
      customStylePrompt: '   ',
    })
    expect(merged).toBe('A knight portrait.')
  })

  it('mergeGenerationFinalImagePrompt matches preset merge', () => {
    const base = 'Hero portrait.'
    const merged = mergeGenerationFinalImagePrompt(base, {
      mode: 'preset',
      styleKey: 'digital',
    })
    expect(merged).toContain('Hero portrait.')
    expect(merged).toContain(getStylePreset('digital').imagePromptAffix)
  })

  it('mergeGenerationFinalImagePrompt custom appends style', () => {
    const base = 'Hero portrait.'
    const merged = mergeGenerationFinalImagePrompt(base, {
      mode: 'custom',
      customStylePrompt: 'Ink wash, minimal',
    })
    expect(merged).toContain('Rendering style:')
    expect(merged).toContain('Ink wash')
  })
})
