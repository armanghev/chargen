import { describe, it, expect } from 'vitest'
import { createHash } from 'crypto'
import { hashApiToken, generateApiKeyMaterial } from '@/lib/api-auth'

describe('hashApiToken', () => {
  it('matches SHA-256 hex of utf8 input', () => {
    const raw = 'test-token-123'
    const expected = createHash('sha256').update(raw, 'utf8').digest('hex')
    expect(hashApiToken(raw)).toBe(expected)
  })
})

describe('generateApiKeyMaterial', () => {
  it('returns unique raw tokens with stable hash relationship', () => {
    const a = generateApiKeyMaterial()
    const b = generateApiKeyMaterial()
    expect(a.rawToken).not.toBe(b.rawToken)
    expect(a.tokenHash).toBe(hashApiToken(a.rawToken))
    expect(a.prefix).toBe(a.rawToken.slice(0, 8))
    expect(a.rawToken.length).toBeGreaterThan(30)
  })
})
