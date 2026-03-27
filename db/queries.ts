import { eq, and, desc, sql } from 'drizzle-orm'
import { db, projects, characters, users } from './index'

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

export async function createCharacter(data: {
  projectId: string
  userId: string
  name: string
  traits: string[]
  promptUsed: string
  modelUsed: string
  imageUrl: string
  r2Key: string
}) {
  const [row] = await db.insert(characters).values(data).returning()
  return row
}

export async function deleteCharacter(id: string, userId: string) {
  const [row] = await db
    .select({ r2Key: characters.r2Key })
    .from(characters)
    .where(and(eq(characters.id, id), eq(characters.userId, userId)))
  if (!row) return null
  await db
    .delete(characters)
    .where(and(eq(characters.id, id), eq(characters.userId, userId)))
  return row
}

export async function getAllCharactersByUser(userId: string) {
  return db
    .select()
    .from(characters)
    .where(eq(characters.userId, userId))
    .orderBy(desc(characters.createdAt))
}
