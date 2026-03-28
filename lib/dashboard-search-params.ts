export function parseDashboardTraitParams(
  trait: string | string[] | undefined
): string[] {
  if (trait == null) return []
  const arr = Array.isArray(trait) ? trait : [trait]
  return arr.map((t) => t.trim()).filter(Boolean)
}
