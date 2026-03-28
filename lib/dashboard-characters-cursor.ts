import type { DashboardCharacterCursor } from '@/db/queries'

export function encodeDashboardCharactersCursor(
  c: DashboardCharacterCursor
): string {
  return Buffer.from(
    JSON.stringify({ t: c.createdAt.getTime(), i: c.id }),
    'utf8'
  ).toString('base64url')
}

export function decodeDashboardCharactersCursor(
  s: string
): DashboardCharacterCursor | null {
  try {
    const raw = JSON.parse(Buffer.from(s, 'base64url').toString('utf8')) as {
      t?: unknown
      i?: unknown
    }
    if (typeof raw.t !== 'number' || typeof raw.i !== 'string') return null
    return { createdAt: new Date(raw.t), id: raw.i }
  } catch {
    return null
  }
}
