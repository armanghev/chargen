import { describe, it, expect } from 'vitest'
import { getR2PublicUrl } from '../r2'

describe('getR2PublicUrl', () => {
  it('constructs public URL from R2 key', () => {
    process.env.R2_PUBLIC_URL = 'https://pub-abc.r2.dev'
    const url = getR2PublicUrl('characters/test-123.png')
    expect(url).toBe('https://pub-abc.r2.dev/characters/test-123.png')
  })
})
