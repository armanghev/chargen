import { describe, it, expect } from 'vitest'
import {
  activeProjectIdFromPathname,
  isProjectsDashboardPath,
} from '@/lib/projects-path'

describe('activeProjectIdFromPathname', () => {
  it('returns null for /dashboard', () => {
    expect(activeProjectIdFromPathname('/dashboard')).toBeNull()
  })

  it('returns null for /dashboard/', () => {
    expect(activeProjectIdFromPathname('/dashboard/')).toBeNull()
  })

  it('returns project id for /dashboard/[id]', () => {
    expect(activeProjectIdFromPathname('/dashboard/abc-123')).toBe('abc-123')
  })

  it('returns project id for nested routes under project', () => {
    expect(activeProjectIdFromPathname('/dashboard/abc-123/generate')).toBe(
      'abc-123'
    )
    expect(
      activeProjectIdFromPathname('/dashboard/abc-123/characters/char-456')
    ).toBe('abc-123')
  })
})

describe('isProjectsDashboardPath', () => {
  it('is true for /dashboard only', () => {
    expect(isProjectsDashboardPath('/dashboard')).toBe(true)
    expect(isProjectsDashboardPath('/dashboard/')).toBe(true)
    expect(isProjectsDashboardPath('/dashboard/abc')).toBe(false)
  })
})

