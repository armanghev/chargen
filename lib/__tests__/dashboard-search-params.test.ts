import { describe, it, expect } from 'vitest'
import { parseDashboardTraitParams } from '@/lib/dashboard-search-params'

describe('parseDashboardTraitParams', () => {
  it('returns empty for undefined', () => {
    expect(parseDashboardTraitParams(undefined)).toEqual([])
  })

  it('parses single string', () => {
    expect(parseDashboardTraitParams('Brave')).toEqual(['Brave'])
  })

  it('parses array and trims', () => {
    expect(parseDashboardTraitParams([' a ', 'b'])).toEqual(['a', 'b'])
  })

  it('drops empty segments', () => {
    expect(parseDashboardTraitParams(['', '  ', 'ok'])).toEqual(['ok'])
  })
})
