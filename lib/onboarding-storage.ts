const PREFIX = 'chargen:onboarding:' as const

export const ONBOARDING_KEYS = {
  generateTabsTip: `${PREFIX}generate-tabs-tip`,
  // add keys as features ship
} as const

export type OnboardingKey = keyof typeof ONBOARDING_KEYS

export function isDismissed(key: OnboardingKey): boolean {
  if (typeof window === 'undefined') return false
  return window.localStorage.getItem(ONBOARDING_KEYS[key]) === '1'
}

export function dismiss(key: OnboardingKey): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(ONBOARDING_KEYS[key], '1')
}
