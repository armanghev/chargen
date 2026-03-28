import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  ONBOARDING_KEYS,
  isDismissed,
  dismiss,
} from '@/lib/onboarding-storage'

describe('onboarding-storage', () => {
  const store: Record<string, string> = {}

  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k]
    const ls: Storage = {
      get length() {
        return Object.keys(store).length
      },
      clear: () => {
        for (const k of Object.keys(store)) delete store[k]
      },
      getItem: (key: string) =>
        Object.prototype.hasOwnProperty.call(store, key) ? store[key]! : null,
      setItem: (key: string, value: string) => {
        store[key] = value
      },
      removeItem: (key: string) => {
        delete store[key]
      },
      key: (index: number) => Object.keys(store)[index] ?? null,
    }
    vi.stubGlobal('window', { localStorage: ls } as Window & typeof globalThis)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('isDismissed returns false when key missing', () => {
    expect(isDismissed('generateTabsTip')).toBe(false)
  })

  it('dismiss persists and isDismissed returns true', () => {
    dismiss('generateTabsTip')
    expect(window.localStorage.getItem(ONBOARDING_KEYS.generateTabsTip)).toBe(
      '1'
    )
    expect(isDismissed('generateTabsTip')).toBe(true)
  })
})
