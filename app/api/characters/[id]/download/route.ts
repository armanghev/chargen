import { auth } from '@clerk/nextjs/server'
import { and, eq } from 'drizzle-orm'
import sharp from 'sharp'
import { db, characters } from '@/db'
import {
  resolveApiKeyContext,
  charactersInApiKeyScope,
} from '@/lib/api-auth'

export const runtime = 'nodejs'

function slugify(str: string) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function extForMime(mime: string | null): string {
  if (!mime) return 'bin'
  const m = mime.split(';')[0]!.trim().toLowerCase()
  if (m === 'image/png') return 'png'
  if (m === 'image/jpeg' || m === 'image/jpg') return 'jpg'
  if (m === 'image/webp') return 'webp'
  if (m === 'image/gif') return 'gif'
  return 'bin'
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

  let imageRes: Response
  try {
    imageRes = await fetch(character.imageUrl, { cache: 'no-store' })
  } catch {
    return new Response('Image fetch failed', { status: 500 })
  }

  if (!imageRes.ok) return new Response('Image fetch failed', { status: 502 })

  const raw = Buffer.from(await imageRes.arrayBuffer())
  const mime = imageRes.headers.get('content-type')
  const base = slugify(character.name) || 'character'
  const shortId = character.id.slice(0, 8)

  let body: Buffer
  let filename: string
  let contentType: string

  try {
    const png = await sharp(raw).png().toBuffer()
    body = png
    filename = `${base}-${shortId}.png`
    contentType = 'image/png'
  } catch {
    body = raw
    const ext = extForMime(mime)
    filename = `${base}-${shortId}.${ext}`
    contentType = mime ?? 'application/octet-stream'
  }

  const safe = filename.replace(/[^\w.\-]+/g, '_')

  return new Response(new Uint8Array(body), {
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${safe}"`,
    },
  })
}
