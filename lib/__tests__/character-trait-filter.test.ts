import { describe, it, expect } from 'vitest'
import { filterCharactersByTraits } from '@/lib/character-trait-filter'

const base = [
  { id: '1', traits: ['a', 'b'] },
  { id: '2', traits: ['a'] },
  { id: '3', traits: ['c'] },
]

describe('filterCharactersByTraits', () => {
  it('returns all when activeTraits is empty', () => {
    expect(filterCharactersByTraits(base, [])).toEqual(base)
  })

  it('keeps only rows that include every active trait (AND)', () => {
    expect(filterCharactersByTraits(base, ['a']).map((c) => c.id)).toEqual([
      '1',
      '2',
    ])
    expect(filterCharactersByTraits(base, ['a', 'b']).map((c) => c.id)).toEqual([
      '1',
    ])
  })

  it('returns empty array when no row matches', () => {
    expect(filterCharactersByTraits(base, ['a', 'c'])).toEqual([])
  })
})
