import { NextResponse } from 'next/server'
import { desc } from 'drizzle-orm'
import { resolveApiKeyContext, charactersInApiKeyScope } from '@/lib/api-auth'
import { db, characters } from '@/db'

export async function GET(req: Request) {
  const ctx = await resolveApiKeyContext(req)
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const rows = await db
    .select({
      id: characters.id,
      name: characters.name,
      traits: characters.traits,
      imageUrl: characters.imageUrl,
      modelUsed: characters.modelUsed,
      styleKey: characters.styleKey,
      projectId: characters.projectId,
      createdAt: characters.createdAt,
    })
    .from(characters)
    .where(charactersInApiKeyScope(ctx))
    .orderBy(desc(characters.createdAt))

  return NextResponse.json(rows)
}
