import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { resolveApiKeyContext, charactersInApiKeyScope } from '@/lib/api-auth'
import { db, characters } from '@/db'

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await resolveApiKeyContext(req)
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params
  const [row] = await db
    .select({
      id: characters.id,
      name: characters.name,
      traits: characters.traits,
      imageUrl: characters.imageUrl,
      modelUsed: characters.modelUsed,
      projectId: characters.projectId,
      parentCharacterId: characters.parentCharacterId,
      createdAt: characters.createdAt,
    })
    .from(characters)
    .where(and(eq(characters.id, id), charactersInApiKeyScope(ctx)))

  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(row)
}
