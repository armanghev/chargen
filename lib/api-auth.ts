import { createHash, randomBytes } from 'crypto'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { db, characters, userApiKeys, userApiKeyProjects } from '@/db'

export type ApiKeyContext = {
  userId: string
  apiKeyId: string
  projectIds: string[] | 'all'
}

function sha256Hex(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex')
}

/** Hash stored in DB and used for lookup (unique index). */
export function hashApiToken(raw: string): string {
  return sha256Hex(raw)
}

/** Generate a new API secret; show `rawToken` to the user once. */
export function generateApiKeyMaterial(): {
  rawToken: string
  tokenHash: string
  prefix: string
} {
  const rawToken = randomBytes(32).toString('base64url')
  const tokenHash = hashApiToken(rawToken)
  const prefix = rawToken.slice(0, 8)
  return { rawToken, tokenHash, prefix }
}

export async function resolveApiKeyContext(
  req: Request
): Promise<ApiKeyContext | null> {
  const header = req.headers.get('authorization') ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!token) return null

  const candidateHash = sha256Hex(token)

  const [row] = await db
    .select({
      id: userApiKeys.id,
      userId: userApiKeys.userId,
      scopeAllProjects: userApiKeys.scopeAllProjects,
    })
    .from(userApiKeys)
    .where(eq(userApiKeys.tokenHash, candidateHash))

  if (!row) return null

  let projectIds: string[] | 'all' = 'all'
  if (!row.scopeAllProjects) {
    const scoped = await db
      .select({ projectId: userApiKeyProjects.projectId })
      .from(userApiKeyProjects)
      .where(eq(userApiKeyProjects.apiKeyId, row.id))
    projectIds = scoped.map((s) => s.projectId)
  }

  await db
    .update(userApiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(userApiKeys.id, row.id))

  return {
    userId: row.userId,
    apiKeyId: row.id,
    projectIds,
  }
}

/** WHERE clause fragment for characters visible to an API key (Drizzle SQL). */
export function charactersInApiKeyScope(ctx: ApiKeyContext) {
  const userCond = eq(characters.userId, ctx.userId)
  if (ctx.projectIds === 'all') return userCond
  if (ctx.projectIds.length === 0) return sql`false`
  return and(userCond, inArray(characters.projectId, ctx.projectIds))!
}
