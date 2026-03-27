'use server'

import { auth } from '@clerk/nextjs/server'
import { revalidatePath } from 'next/cache'
import { and, eq, inArray } from 'drizzle-orm'
import { db, projects, userApiKeys, userApiKeyProjects } from '@/db'
import { deleteUserApiKey } from '@/db/queries'
import { generateApiKeyMaterial } from '@/lib/api-auth'
import { ensureClerkUserInDb } from '@/lib/ensure-clerk-user'

export type CreateApiKeyState = { error?: string; secret?: string }

export async function createApiKeyAction(
  _prevState: CreateApiKeyState,
  formData: FormData
): Promise<CreateApiKeyState> {
  const { userId } = await auth()
  if (!userId) return { error: 'Unauthorized' }

  await ensureClerkUserInDb(userId)

  const name = (formData.get('name') as string)?.trim() || ''
  const scopeMode = formData.get('scope') as string
  const scopeAllProjects = scopeMode === 'all'
  const projectIds = formData.getAll('projectId').map(String)

  if (!scopeAllProjects && projectIds.length === 0) {
    return {
      error: 'Select at least one project, or choose access to all projects.',
    }
  }

  if (!scopeAllProjects) {
    const valid = await db
      .select({ id: projects.id })
      .from(projects)
      .where(
        and(eq(projects.userId, userId), inArray(projects.id, projectIds))
      )
    if (valid.length !== projectIds.length) {
      return { error: 'Invalid project selection.' }
    }
  }

  const { rawToken, tokenHash, prefix } = generateApiKeyMaterial()

  const [row] = await db
    .insert(userApiKeys)
    .values({
      userId,
      name: name || null,
      tokenHash,
      prefix,
      scopeAllProjects,
    })
    .returning({ id: userApiKeys.id })

  if (!scopeAllProjects) {
    await db.insert(userApiKeyProjects).values(
      projectIds.map((projectId) => ({
        apiKeyId: row.id,
        projectId,
      }))
    )
  }

  revalidatePath('/settings/api-keys')
  return { secret: rawToken }
}

export async function revokeApiKeyAction(apiKeyId: string): Promise<{
  error?: string
}> {
  const { userId } = await auth()
  if (!userId) return { error: 'Unauthorized' }

  await deleteUserApiKey(apiKeyId, userId)
  revalidatePath('/settings/api-keys')
  return {}
}
