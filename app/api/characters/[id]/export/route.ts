import { auth } from '@clerk/nextjs/server'
import { and, eq } from 'drizzle-orm'
import JSZip from 'jszip'
import { db, characters } from '@/db'
import { getCharacterFamily } from '@/db/queries'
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

/** Flat name in the zip root: readable name slug + short id so names stay unique. */
function portraitFilename(c: { name: string; id: string }) {
  return `${slugify(c.name) || 'character'}-${c.id.slice(0, 8)}.png`
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  let character: typeof characters.$inferSelect | null = null
  let userId: string

  const apiCtx = await resolveApiKeyContext(req)
  if (apiCtx) {
    userId = apiCtx.userId
    const [row] = await db
      .select()
      .from(characters)
      .where(and(eq(characters.id, id), charactersInApiKeyScope(apiCtx)))
    character = row ?? null
  } else {
    const { userId: uid } = await auth()
    if (!uid) return new Response('Unauthorized', { status: 401 })
    userId = uid
    const [row] = await db
      .select()
      .from(characters)
      .where(and(eq(characters.id, id), eq(characters.userId, userId)))
    character = row ?? null
  }

  if (!character) return new Response('Not found', { status: 404 })

  const family = await getCharacterFamily(character.id, character.projectId, userId)
  if (family.length === 0) return new Response('Not found', { status: 404 })

  let imageParts: { c: (typeof family)[number]; imageBuffer: ArrayBuffer }[]
  try {
    imageParts = await Promise.all(
      family.map(async (c) => {
        const imageRes = await fetch(c.imageUrl)
        if (!imageRes.ok) throw new Error('bad status')
        return { c, imageBuffer: await imageRes.arrayBuffer() }
      })
    )
  } catch {
    return new Response('Image fetch failed', { status: 500 })
  }

  const zip = new JSZip()
  const jsonCharacters: Record<string, unknown>[] = []

  for (const { c, imageBuffer } of imageParts) {
    const filename = portraitFilename(c)
    zip.file(filename, imageBuffer)
    jsonCharacters.push({
      id: c.id,
      name: c.name,
      traits: c.traits,
      prompt_used: c.promptUsed,
      model_used: c.modelUsed,
      parent_character_id: c.parentCharacterId ?? null,
      created_at: c.createdAt,
      image_file: filename,
    })
  }

  zip.file(
    'characters.json',
    JSON.stringify({ characters: jsonCharacters }, null, 2)
  )

  const zipBuffer = await zip.generateAsync({ type: 'nodebuffer' })
  const root = family[0]!
  const filename = `character-family-${slugify(root.name)}-${root.id.slice(0, 8)}.zip`

  return new Response(new Uint8Array(zipBuffer), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
