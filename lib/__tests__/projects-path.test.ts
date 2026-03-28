import { describe, it, expect } from 'vitest'
import {
  activeProjectIdFromPathname,
  isProjectsDashboardPath,
} from '@/lib/projects-path'

describe('activeProjectIdFromPathname', () => {
  it('returns null for /projects', () => {
    expect(activeProjectIdFromPathname('/projects')).toBeNull()
  })

  it('returns null for /projects/', () => {
    expect(activeProjectIdFromPathname('/projects/')).toBeNull()
  })

  it('returns project id for /projects/[id]', () => {
    expect(activeProjectIdFromPathname('/projects/abc-123')).toBe('abc-123')
  })

  it('returns project id for nested routes under project', () => {
    expect(activeProjectIdFromPathname('/projects/abc-123/generate')).toBe(
      'abc-123'
    )
    expect(
      activeProjectIdFromPathname('/projects/abc-123/characters/char-456')
    ).toBe('abc-123')
  })
})

describe('isProjectsDashboardPath', () => {
  it('is true for /projects only', () => {
    expect(isProjectsDashboardPath('/projects')).toBe(true)
    expect(isProjectsDashboardPath('/projects/')).toBe(true)
    expect(isProjectsDashboardPath('/projects/abc')).toBe(false)
  })
})

