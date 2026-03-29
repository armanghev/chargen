/**
 * Pure trait AND-filter for gallery rows. Empty activeTraits means no filter.
 */
export function filterCharactersByTraits<T extends { traits: string[] }>(
  characters: T[],
  activeTraits: string[]
): T[] {
  if (activeTraits.length === 0) return characters
  return characters.filter((c) =>
    activeTraits.every((t) => c.traits.includes(t))
  )
}
