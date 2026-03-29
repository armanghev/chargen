'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { isRedirectError } from 'next/dist/client/components/redirect-error'
import { createProjectAction } from '@/app/(app)/dashboard/actions'
import { toast } from 'sonner'

import { getFocusableIn } from '@/lib/focus-trap'

const defaultTriggerClassName =
  'px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-sm font-medium transition-colors'

export function CreateProjectModal({
  triggerLabel = 'New Project',
  triggerClassName,
}: {
  triggerLabel?: string
  triggerClassName?: string
} = {}) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const nameId = useId()
  const descriptionId = useId()
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (pending) return
    const form = e.currentTarget
    setPending(true)
    try {
      const result = await createProjectAction(new FormData(form))
      form.reset()
      setOpen(false)
      toast.success('Project created')
      if (result?.projectId) {
        router.push(`/dashboard/${result.projectId}`)
      }
    } catch (err) {
      if (isRedirectError(err)) throw err
      toast.error(
        err instanceof Error ? err.message : 'Failed to create project'
      )
    } finally {
      setPending(false)
    }
  }

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    previousFocusRef.current = document.activeElement as HTMLElement | null
    const t = window.setTimeout(() => nameInputRef.current?.focus(), 0)
    return () => {
      window.clearTimeout(t)
      document.body.style.overflow = prev
      queueMicrotask(() => previousFocusRef.current?.focus?.())
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !pending) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, pending])

  useEffect(() => {
    if (!open) return
    const panel = panelRef.current
    if (!panel) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Tab') return
      const nodes = getFocusableIn(panel)
      if (nodes.length === 0) return
      const first = nodes[0]!
      const last = nodes[nodes.length - 1]!
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault()
          last.focus()
        }
      } else if (document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    panel.addEventListener('keydown', onKeyDown)
    return () => panel.removeEventListener('keydown', onKeyDown)
  }, [open])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          triggerClassName
            ? `${defaultTriggerClassName} ${triggerClassName}`
            : defaultTriggerClassName
        }
      >
        {triggerLabel}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-modal flex items-center justify-center bg-foreground/45"
          onClick={() => !pending && setOpen(false)}
          role="presentation"
        >
          <div
            ref={panelRef}
            className="bg-card border border-border rounded-xl p-6 w-full max-w-md shadow-lg mx-4"
            onClick={(e) => e.stopPropagation()}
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
                <label
                  htmlFor={nameId}
                  className="block text-sm text-muted-foreground mb-1"
                >
                  Name *
                </label>
                <input
                  ref={nameInputRef}
                  id={nameId}
                  name="name"
                  required
                  className="w-full bg-input border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring/40"
                  placeholder="My AI Project"
                />
              </div>
              <div>
                <label
                  htmlFor={descriptionId}
                  className="block text-sm text-muted-foreground mb-1"
                >
                  Description
                </label>
                <textarea
                  id={descriptionId}
                  name="description"
                  rows={2}
                  className="w-full bg-input border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring/40 resize-none"
                  placeholder="Optional description"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setOpen(false)}
                  className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pending}
                  aria-busy={pending}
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
