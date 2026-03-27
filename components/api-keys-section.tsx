'use client'

import { useRouter } from 'next/navigation'
import { useActionState, useEffect, useState } from 'react'
import {
  createApiKeyAction,
  revokeApiKeyAction,
  type CreateApiKeyState,
} from '@/app/(app)/settings/api-keys/actions'

type ProjectRow = {
  id: string
  name: string
  description: string | null
}

type KeyRow = {
  id: string
  name: string | null
  prefix: string
  scopeAllProjects: boolean
  createdAt: Date
  lastUsedAt: Date | null
  scopedProjects: { id: string; name: string }[]
}

const initialCreateState: CreateApiKeyState = {}

export function ApiKeysSection({
  keys,
  projects,
}: {
  keys: KeyRow[]
  projects: ProjectRow[]
}) {
  const [createState, createFormAction, createPending] = useActionState(
    createApiKeyAction,
    initialCreateState
  )
  const [scopeMode, setScopeMode] = useState<'all' | 'selected'>('all')
  const [revoking, setRevoking] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    if (createState.secret) router.refresh()
  }, [createState.secret, router])

  return (
    <div className="space-y-10">
      <section className="rounded-lg border border-border bg-card/80 p-6">
        <h2 className="text-lg font-semibold text-foreground mb-1">Create API key</h2>
        <p className="text-sm text-muted-foreground mb-6">
          Use the key in{' '}
          <code className="text-foreground/90">Authorization: Bearer &lt;token&gt;</code>{' '}
          requests. Copy it now — it is only shown once.
        </p>

        <form action={createFormAction} className="space-y-4 max-w-xl">
          <div>
            <label htmlFor="name" className="block text-sm text-foreground/90 mb-1">
              Label (optional)
            </label>
            <input
              id="name"
              name="name"
              type="text"
              placeholder="e.g. CI, local script"
              className="w-full rounded-md border border-border bg-input px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-sm text-foreground/90">Access scope</span>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="radio"
                name="scope"
                value="all"
                checked={scopeMode === 'all'}
                onChange={() => setScopeMode('all')}
              />
              All my projects
            </label>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="radio"
                name="scope"
                value="selected"
                checked={scopeMode === 'selected'}
                onChange={() => setScopeMode('selected')}
              />
              Selected projects only
            </label>
          </div>

          {scopeMode === 'selected' && (
            <div className="rounded-md border border-border p-3 space-y-2 max-h-48 overflow-y-auto bg-muted/40">
              {projects.length === 0 ? (
                <p className="text-sm text-muted-foreground">No projects yet. Create a project first.</p>
              ) : (
                projects.map((p) => (
                  <label
                    key={p.id}
                    className="flex items-center gap-2 text-sm text-foreground"
                  >
                    <input type="checkbox" name="projectId" value={p.id} />
                    {p.name}
                  </label>
                ))
              )}
            </div>
          )}

          {createState.error && (
            <p className="text-sm text-red-400">{createState.error}</p>
          )}

          {createState.secret && (
            <div className="rounded-md border border-amber-900/50 bg-amber-950/40 p-3">
              <p className="text-xs text-amber-200/90 mb-2 font-medium">
                Copy your API key now — you will not see it again.
              </p>
              <code className="block break-all text-sm text-amber-100 font-mono bg-black/30 p-2 rounded">
                {createState.secret}
              </code>
            </div>
          )}

          <button
            type="submit"
            disabled={createPending}
            className="rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm font-medium disabled:opacity-50 hover:bg-primary/90"
          >
            {createPending ? 'Creating…' : 'Generate key'}
          </button>
        </form>
      </section>

      <section>
        <h2 className="text-lg font-semibold text-foreground mb-4">Your keys</h2>
        {keys.length === 0 ? (
          <p className="text-muted-foreground text-sm">No API keys yet.</p>
        ) : (
          <ul className="space-y-3">
            {keys.map((k) => (
              <li
                key={k.id}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border border-border bg-card/60 px-4 py-3"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-foreground font-medium">
                      {k.name || 'Unnamed key'}
                    </span>
                    <code className="text-xs text-muted-foreground font-mono">
                      {k.prefix}…
                    </code>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {k.scopeAllProjects
                      ? 'All projects'
                      : k.scopedProjects.length === 0
                        ? 'No projects'
                        : k.scopedProjects.map((p) => p.name).join(', ')}
                  </p>
                  <p className="text-xs text-muted-foreground/80 mt-0.5">
                    Created {k.createdAt.toLocaleString()}
                    {k.lastUsedAt
                      ? ` · Last used ${k.lastUsedAt.toLocaleString()}`
                      : ''}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={revoking === k.id}
                  onClick={async () => {
                    if (!confirm('Revoke this key? Integrations using it will stop working.')) return
                    setRevoking(k.id)
                    try {
                      const err = await revokeApiKeyAction(k.id)
                      if (err.error) alert(err.error)
                      else router.refresh()
                    } finally {
                      setRevoking(null)
                    }
                  }}
                  className="shrink-0 rounded-md border border-red-900/60 text-red-300 px-3 py-1.5 text-sm hover:bg-red-950/40 disabled:opacity-50"
                >
                  {revoking === k.id ? 'Revoking…' : 'Revoke'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
