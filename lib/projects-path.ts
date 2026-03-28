/**
 * Returns the project segment id for routes under /projects/[id]/...
 * For /projects (index) returns null.
 */
export function activeProjectIdFromPathname(pathname: string): string | null {
  const trimmed = pathname.replace(/\/$/, '') || '/'
  if (trimmed === '/projects') return null
  const match = /^\/projects\/([^/]+)/.exec(trimmed)
  return match?.[1] ?? null
}

export function isProjectsDashboardPath(pathname: string): boolean {
  const trimmed = pathname.replace(/\/$/, '') || '/'
  return trimmed === '/projects'
}
