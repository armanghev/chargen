'use client'

import { useState } from 'react'
import { createProjectAction } from '@/app/(app)/projects/actions'
import { toast } from 'sonner'

export function CreateProjectModal() {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setPending(true)
    try {
      await createProjectAction(new FormData(e.currentTarget))
      toast.success('Project created')
      setOpen(false)
      e.currentTarget.reset()
    } catch {
      toast.error('Failed to create project')
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-sm font-medium transition-colors"
      >
        New Project
      </button>

      {open && (
        <div
          className="fixed inset-0 bg-foreground/40 flex items-center justify-center z-50"
          onClick={() => setOpen(false)}
          onKeyDown={(ev) => ev.key === 'Escape' && setOpen(false)}
          role="presentation"
        >
          <div
            className="bg-card border border-border rounded-xl p-6 w-full max-w-md shadow-lg"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-project-title"
          >
            <h2
              id="create-project-title"
              className="text-lg font-semibold text-foreground mb-4"
            >
              New Project
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm text-muted-foreground mb-1">
                  Name *
                </label>
                <input
                  name="name"
                  required
                  autoFocus
                  className="w-full bg-input border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring/40"
                  placeholder="My AI Project"
                />
              </div>
              <div>
                <label className="block text-sm text-muted-foreground mb-1">
                  Description
                </label>
                <textarea
                  name="description"
                  rows={2}
                  className="w-full bg-input border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring/40 resize-none"
                  placeholder="Optional description"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pending}
                  className="px-4 py-2 bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground rounded-lg text-sm font-medium transition-colors"
                >
                  {pending ? 'Creating…' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
