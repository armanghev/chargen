import { describe, it, expect } from 'vitest'
import { filterCharactersBySearchQuery } from '@/lib/character-search-filter'

type Row = { name: string; traits: string[] }

describe('filterCharactersBySearchQuery', () => {
  const rows: Row[] = [
    { name: 'Ada', traits: ['pilot', 'brave'] },
    { name: 'Beta', traits: ['engineer'] },
  ]

  it('returns all rows when query is empty or whitespace', () => {
    expect(filterCharactersBySearchQuery(rows, '')).toEqual(rows)
    expect(filterCharactersBySearchQuery(rows, '   ')).toEqual(rows)
  })

  it('matches name substring case-insensitively', () => {
    expect(filterCharactersBySearchQuery(rows, 'ada')).toEqual([rows[0]])
  })

  it('matches trait substring case-insensitively', () => {
    expect(filterCharactersBySearchQuery(rows, 'engin')).toEqual([rows[1]])
  })

  it('matches if name OR any trait matches', () => {
    expect(filterCharactersBySearchQuery(rows, 'pilot')).toEqual([rows[0]])
  })

  it('returns empty array when nothing matches', () => {
    expect(filterCharactersBySearchQuery(rows, 'zzz')).toEqual([])
  })

  it('matches unicode substrings in name', () => {
    const unicode: Row[] = [{ name: 'José', traits: ['pilot'] }]
    expect(filterCharactersBySearchQuery(unicode, 'josé')).toEqual(unicode)
    expect(filterCharactersBySearchQuery(unicode, 'JOS')).toEqual(unicode)
  })
})
