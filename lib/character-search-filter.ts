/**
 * Client-side character search (v1). Matches name or any trait substring.
 * Server-backed / full-text search is a v2 follow-up.
 */

export function normalizeSearchQuery(q: string): string {
  return q.trim()
}

export function characterMatchesSearchQuery(
  row: { name: string; traits: string[] },
  rawQuery: string
): boolean {
  const needle = normalizeSearchQuery(rawQuery)
  if (needle === '') return true
  const lower = needle.toLowerCase()
  if (row.name.toLowerCase().includes(lower)) return true
  return row.traits.some((t) => t.toLowerCase().includes(lower))
}

export function filterCharactersBySearchQuery<
  T extends { name: string; traits: string[] },
>(characters: T[], rawQuery: string): T[] {
  if (normalizeSearchQuery(rawQuery) === '') return characters
  return characters.filter((c) => characterMatchesSearchQuery(c, rawQuery))
}
