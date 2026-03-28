import { eq, and, desc, inArray, sql, isNull, or, lt } from 'drizzle-orm'
import {
  db,
  projects,
  characters,
  users,
  userApiKeys,
  userApiKeyProjects,
} from './index'

export async function upsertUser(id: string, email: string) {
  await db.insert(users).values({ id, email }).onConflictDoUpdate({
    target: users.id,
    set: { email },
  })
}

export async function getProjectsByUser(userId: string) {
  const rows = await db
    .select({
      id: projects.id,
      name: projects.name,
      description: projects.description,
      createdAt: projects.createdAt,
      characterCount: sql<number>`count(${characters.id})::int`,
    })
    .from(projects)
    .leftJoin(characters, eq(characters.projectId, projects.id))
    .where(eq(projects.userId, userId))
    .groupBy(projects.id)
    .orderBy(desc(projects.createdAt))
  return rows
}

export async function getProjectById(id: string, userId: string) {
  const [row] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, id), eq(projects.userId, userId)))
  return row ?? null
}

export async function createProject(
  userId: string,
  name: string,
  description?: string
) {
  const [row] = await db
    .insert(projects)
    .values({ userId, name, description })
    .returning()
  return row
}

export async function deleteProject(id: string, userId: string) {
  await db
    .delete(projects)
    .where(and(eq(projects.id, id), eq(projects.userId, userId)))
}

export async function getCharactersByProject(projectId: string, userId: string) {
  return db
    .select()
    .from(characters)
    .where(
      and(
        eq(characters.projectId, projectId),
        eq(characters.userId, userId),
        isNull(characters.parentCharacterId)
      )
    )
    .orderBy(desc(characters.createdAt))
}

/** All character rows for the project (roots and variants), newest first. */
export async function getAllCharactersByProject(projectId: string, userId: string) {
  return db
    .select()
    .from(characters)
    .where(
      and(eq(characters.projectId, projectId), eq(characters.userId, userId))
    )
    .orderBy(desc(characters.createdAt))
}

export async function getCharacterById(id: string, userId: string) {
  const [row] = await db
    .select()
    .from(characters)
    .where(and(eq(characters.id, id), eq(characters.userId, userId)))
  return row ?? null
}

export async function getCharacterVariants(
  parentCharacterId: string,
  projectId: string,
  userId: string
) {
  return db
    .select()
    .from(characters)
    .where(
      and(
        eq(characters.parentCharacterId, parentCharacterId),
        eq(characters.projectId, projectId),
        eq(characters.userId, userId)
      )
    )
    .orderBy(desc(characters.createdAt))
}

/** Root of the variant tree + all descendants in breadth-first order (base first). */
export async function getCharacterFamily(
  startCharacterId: string,
  projectId: string,
  userId: string
) {
  const start = await getCharacterById(startCharacterId, userId)
  if (!start || start.projectId !== projectId) return []

  let root = start
  while (root.parentCharacterId) {
    const parent = await getCharacterById(root.parentCharacterId, userId)
    if (!parent || parent.projectId !== projectId) break
    root = parent
  }

  const result: (typeof characters.$inferSelect)[] = []
  const queue: (typeof characters.$inferSelect)[] = [root]

  while (queue.length > 0) {
    const node = queue.shift()!
    result.push(node)
    const children = await getCharacterVariants(node.id, projectId, userId)
    const oldestFirst = [...children].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
    )
    queue.push(...oldestFirst)
  }

  return result
}

export async function createCharacter(data: {
  projectId: string
  userId: string
  name: string
  traits: string[]
  promptUsed: string
  modelUsed: string
  imageUrl: string
  r2Key: string
  parentCharacterId?: string | null
  styleKey?: string | null
}) {
  const inserted = (await db
    .insert(characters)
    .values({
      projectId: data.projectId,
      userId: data.userId,
      name: data.name,
      traits: data.traits,
      promptUsed: data.promptUsed,
      modelUsed: data.modelUsed,
      imageUrl: data.imageUrl,
      r2Key: data.r2Key,
      parentCharacterId: data.parentCharacterId ?? null,
      styleKey: data.styleKey ?? null,
    })
    .returning()) as (typeof characters.$inferSelect)[]
  const row = inserted[0]
  if (!row) throw new Error('Failed to create character')
  return row
}

/** All descendants of `characterId` (not including the root), breadth-first. */
export async function getDescendantCharacters(
  characterId: string,
  userId: string
): Promise<(typeof characters.$inferSelect)[]> {
  const result: (typeof characters.$inferSelect)[] = []
  const queue: string[] = [characterId]
  while (queue.length > 0) {
    const parentId = queue.shift()!
    const children = await db
      .select()
      .from(characters)
      .where(
        and(eq(characters.parentCharacterId, parentId), eq(characters.userId, userId))
      )
    for (const c of children) {
      result.push(c)
      queue.push(c.id)
    }
  }
  return result
}

export async function deleteCharacter(
  id: string,
  userId: string
): Promise<{ r2Keys: string[] } | null> {
  const [row] = await db
    .select({ r2Key: characters.r2Key })
    .from(characters)
    .where(and(eq(characters.id, id), eq(characters.userId, userId)))
  if (!row) return null
  const descendants = await getDescendantCharacters(id, userId)
  const r2Keys = [row.r2Key, ...descendants.map((d) => d.r2Key)]
  await db
    .delete(characters)
    .where(and(eq(characters.id, id), eq(characters.userId, userId)))
  return { r2Keys }
}

export async function updateCharacterImage(
  id: string,
  userId: string,
  imageUrl: string,
  r2Key: string
) {
  const [row] = await db
    .update(characters)
    .set({ imageUrl, r2Key })
    .where(and(eq(characters.id, id), eq(characters.userId, userId)))
    .returning()
  return row ?? null
}

export async function getAllCharactersByUser(userId: string) {
  return db
    .select()
    .from(characters)
    .where(eq(characters.userId, userId))
    .orderBy(desc(characters.createdAt))
}

export type DashboardCharacterCursor = { createdAt: Date; id: string }

function dashboardRowMatchesSearchSql(q: string) {
  const n = q.trim().toLowerCase()
  if (!n) return null
  return sql`(
    strpos(lower(${characters.name}), ${n}) > 0
    OR EXISTS (
      SELECT 1 FROM jsonb_array_elements_text(${characters.traits}) AS x
      WHERE strpos(lower(x::text), ${n}) > 0
    )
  )`
}

/** Newest first; stable tie-break on id. Pass `limit + 1` to detect a next page. */
export async function getCharactersDashboardPage(
  userId: string,
  opts: {
    projectId?: string
    limit: number
    cursor?: DashboardCharacterCursor | null
    /** Substring match on name or any trait (same rules as client filter) */
    searchQuery?: string
    /** Exact trait strings; character must include every selected trait */
    traitFilters?: string[]
  }
) {
  const conditions = [eq(characters.userId, userId)]
  if (opts.projectId) {
    conditions.push(eq(characters.projectId, opts.projectId))
  }

  const searchFr = dashboardRowMatchesSearchSql(opts.searchQuery ?? '')
  if (searchFr) {
    conditions.push(searchFr)
  }

  for (const t of opts.traitFilters ?? []) {
    const trimmed = t.trim()
    if (!trimmed) continue
    conditions.push(
      sql`${characters.traits} @> ${JSON.stringify([trimmed])}::jsonb`
    )
  }

  if (opts.cursor) {
    const c = opts.cursor
    conditions.push(
      or(
        lt(characters.createdAt, c.createdAt),
        and(eq(characters.createdAt, c.createdAt), lt(characters.id, c.id))
      )!
    )
  }

  return db
    .select()
    .from(characters)
    .where(and(...conditions))
    .orderBy(desc(characters.createdAt), desc(characters.id))
    .limit(opts.limit)
}

/**
 * Distinct trait strings among this user’s characters that match `searchQuery`
 * (name or trait substring). Used for the all-characters trait picker.
 */
export async function listDashboardTraitsForUser(
  userId: string,
  searchQueryRaw: string
) {
  const searchFr = dashboardRowMatchesSearchSql(searchQueryRaw)
  const rowWhere = searchFr
    ? and(eq(characters.userId, userId), searchFr)
    : eq(characters.userId, userId)

  const result = await db.execute(
    sql`SELECT DISTINCT traits_col AS trait
        FROM ${characters}
        CROSS JOIN LATERAL jsonb_array_elements_text(${characters.traits}) AS traits_col
        WHERE ${rowWhere}
        ORDER BY 1
        LIMIT 400`
  )

  const rows = result.rows as { trait: string }[]
  return rows.map((r) => r.trait).filter(Boolean)
}

export async function listUserApiKeysWithScope(userId: string) {
  const keys = await db
    .select({
      id: userApiKeys.id,
      name: userApiKeys.name,
      prefix: userApiKeys.prefix,
      scopeAllProjects: userApiKeys.scopeAllProjects,
      createdAt: userApiKeys.createdAt,
      lastUsedAt: userApiKeys.lastUsedAt,
    })
    .from(userApiKeys)
    .where(eq(userApiKeys.userId, userId))
    .orderBy(desc(userApiKeys.createdAt))

  const scopedKeyIds = keys
    .filter((k) => !k.scopeAllProjects)
    .map((k) => k.id)
  if (scopedKeyIds.length === 0) {
    return keys.map((k) => ({
      ...k,
      scopedProjects: [] as { id: string; name: string }[],
    }))
  }

  const links = await db
    .select({
      apiKeyId: userApiKeyProjects.apiKeyId,
      projectId: projects.id,
      projectName: projects.name,
    })
    .from(userApiKeyProjects)
    .innerJoin(projects, eq(userApiKeyProjects.projectId, projects.id))
    .where(inArray(userApiKeyProjects.apiKeyId, scopedKeyIds))

  const byKey = new Map<string, { id: string; name: string }[]>()
  for (const l of links) {
    const arr = byKey.get(l.apiKeyId) ?? []
    arr.push({ id: l.projectId, name: l.projectName })
    byKey.set(l.apiKeyId, arr)
  }

  return keys.map((k) => ({
    ...k,
    scopedProjects: k.scopeAllProjects ? [] : (byKey.get(k.id) ?? []),
  }))
}

export async function deleteUserApiKey(apiKeyId: string, userId: string) {
  await db
    .delete(userApiKeys)
    .where(and(eq(userApiKeys.id, apiKeyId), eq(userApiKeys.userId, userId)))
}
