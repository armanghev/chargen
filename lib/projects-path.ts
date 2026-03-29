/**
 * Returns the project segment id for routes under /dashboard/[id]/...
 * For /dashboard (index) returns null.
 */
export function activeProjectIdFromPathname(pathname: string): string | null {
  const trimmed = pathname.replace(/\/$/, '') || '/'
  if (trimmed === '/dashboard') return null
  const match = /^\/dashboard\/([^/]+)/.exec(trimmed)
  return match?.[1] ?? null
}

export function isProjectsDashboardPath(pathname: string): boolean {
  const trimmed = pathname.replace(/\/$/, '') || '/'
  return trimmed === '/dashboard'
}
