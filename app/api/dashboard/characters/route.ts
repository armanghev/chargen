import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { getCharactersDashboardPage } from '@/db/queries'
import {
  decodeDashboardCharactersCursor,
  encodeDashboardCharactersCursor,
} from '@/lib/dashboard-characters-cursor'
import { parseDashboardTraitParams } from '@/lib/dashboard-search-params'

const DEFAULT_LIMIT = 24
const MAX_LIMIT = 48

export async function GET(req: Request) {
  const { userId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const url = new URL(req.url)
  const cursorParam = url.searchParams.get('cursor')
  const q = url.searchParams.get('q') ?? ''
  const traitFilters = parseDashboardTraitParams(
    url.searchParams.getAll('trait')
  )
  const limitRaw = url.searchParams.get('limit')
  let limit = DEFAULT_LIMIT
  if (limitRaw) {
    const n = Number.parseInt(limitRaw, 10)
    if (Number.isFinite(n) && n > 0) {
      limit = Math.min(Math.floor(n), MAX_LIMIT)
    }
  }

  let cursor = null as ReturnType<typeof decodeDashboardCharactersCursor>
  if (cursorParam) {
    cursor = decodeDashboardCharactersCursor(cursorParam)
    if (!cursor) {
      return NextResponse.json({ error: 'Invalid cursor' }, { status: 400 })
    }
  }

  const fetchLimit = limit + 1
  const rows = await getCharactersDashboardPage(userId, {
    limit: fetchLimit,
    cursor,
    searchQuery: q,
    traitFilters,
  })

  const hasMore = rows.length > limit
  const slice = hasMore ? rows.slice(0, limit) : rows
  const last = slice[slice.length - 1]
  const nextCursor =
    hasMore && last
      ? encodeDashboardCharactersCursor({
          createdAt: last.createdAt,
          id: last.id,
        })
      : null

  return NextResponse.json({
    items: slice.map((c) => ({
      id: c.id,
      projectId: c.projectId,
      name: c.name,
      traits: c.traits,
      imageUrl: c.imageUrl,
      createdAt: c.createdAt.toISOString(),
      isVariant: c.parentCharacterId != null,
    })),
    nextCursor,
  })
}
