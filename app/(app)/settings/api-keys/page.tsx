import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { getProjectsByUser, listUserApiKeysWithScope } from '@/db/queries'
import { ensureClerkUserInDb } from '@/lib/ensure-clerk-user'
import { ApiKeysSection } from '@/components/api-keys-section'

export default async function ApiKeysPage() {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  await ensureClerkUserInDb(userId)

  const [keys, projects] = await Promise.all([
    listUserApiKeysWithScope(userId),
    getProjectsByUser(userId),
  ])

  return (
    <div className="max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold text-foreground mb-2">API keys</h1>
      <p className="text-muted-foreground text-sm mb-8">
        Programmatic access to the CharGen API. Each key is private to your account
        and can be limited to specific projects.
      </p>
      <ApiKeysSection keys={keys} projects={projects} />
    </div>
  )
}
