import { describe, it, expect } from 'vitest'

const BASE = 'http://localhost:3000'
/** Raw secret from Settings → API keys; must exist in DB for integration runs. */
const KEY = process.env.CHARGEN_TEST_API_KEY ?? ''

const runIntegration =
  !!process.env.CHARGEN_TEST_API_KEY && process.env.RUN_API_INTEGRATION === '1'

describe.skipIf(!runIntegration)('GET /api/characters', () => {
  it('returns 401 without auth header', async () => {
    const res = await fetch(`${BASE}/api/characters`)
    expect(res.status).toBe(401)
  })

  it('returns 401 with wrong key', async () => {
    const res = await fetch(`${BASE}/api/characters`, {
      headers: { Authorization: 'Bearer wrong-key' },
    })
    expect(res.status).toBe(401)
  })

  it('returns 200 with correct key', async () => {
    const res = await fetch(`${BASE}/api/characters`, {
      headers: { Authorization: `Bearer ${KEY}` },
    })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(Array.isArray(body)).toBe(true)
  })
})

describe.skipIf(!runIntegration)('GET /api/characters/[id]', () => {
  it('returns 404 for non-existent ID', async () => {
    const res = await fetch(
      `${BASE}/api/characters/00000000-0000-0000-0000-000000000000`,
      {
        headers: { Authorization: `Bearer ${KEY}` },
      }
    )
    expect(res.status).toBe(404)
  })
})
