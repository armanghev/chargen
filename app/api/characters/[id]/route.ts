import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { verifyApiKey } from '@/lib/api-auth'
import { db, characters } from '@/db'

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!verifyApiKey(req)) {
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
      createdAt: characters.createdAt,
    })
    .from(characters)
    .where(eq(characters.id, id))

  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(row)
}
