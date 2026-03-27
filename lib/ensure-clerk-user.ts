import { clerkClient } from '@clerk/nextjs/server'
import { upsertUser } from '@/db/queries'

/** Ensures a row exists in `users` for this Clerk id (webhook may not have run yet). */
export async function ensureClerkUserInDb(userId: string) {
  const client = await clerkClient()
  const user = await client.users.getUser(userId)
  const email =
    user.emailAddresses[0]?.emailAddress?.trim() ||
    `${userId.replace(/[^a-zA-Z0-9_-]/g, '_')}@placeholder.clerk`
  await upsertUser(userId, email)
}
