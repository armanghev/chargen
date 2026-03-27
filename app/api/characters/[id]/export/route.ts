import { auth } from '@clerk/nextjs/server'
import { and, eq } from 'drizzle-orm'
import JSZip from 'jszip'
import { db, characters } from '@/db'
import {
  resolveApiKeyContext,
  charactersInApiKeyScope,
} from '@/lib/api-auth'

function slugify(str: string) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  let character: typeof characters.$inferSelect | null = null

  const apiCtx = await resolveApiKeyContext(req)
  if (apiCtx) {
    const [row] = await db
      .select()
      .from(characters)
      .where(and(eq(characters.id, id), charactersInApiKeyScope(apiCtx)))
    character = row ?? null
  } else {
    const { userId } = await auth()
    if (!userId) return new Response('Unauthorized', { status: 401 })
    const [row] = await db
      .select()
      .from(characters)
      .where(and(eq(characters.id, id), eq(characters.userId, userId)))
    character = row ?? null
  }

  if (!character) return new Response('Not found', { status: 404 })

  const imageRes = await fetch(character.imageUrl)
  if (!imageRes.ok) return new Response('Image fetch failed', { status: 500 })
  const imageBuffer = await imageRes.arrayBuffer()

  const zip = new JSZip()
  zip.file('portrait.png', imageBuffer)
  zip.file(
    'character.json',
    JSON.stringify(
      {
        name: character.name,
        traits: character.traits,
        prompt_used: character.promptUsed,
        model_used: character.modelUsed,
        parent_character_id: character.parentCharacterId ?? null,
        created_at: character.createdAt,
      },
      null,
      2
    )
  )

  const zipBuffer = await zip.generateAsync({ type: 'nodebuffer' })
  const filename = `character-${slugify(character.name)}-${character.id.slice(0, 8)}.zip`

  return new Response(new Uint8Array(zipBuffer), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
