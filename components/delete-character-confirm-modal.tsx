'use client'

import { useEffect, useId, useRef } from 'react'

import { getFocusableIn } from '@/lib/focus-trap'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  isVariant: boolean
  charName: string
  onConfirm: () => Promise<void>
  /** While delete request is in flight */
  pending?: boolean
}

export function DeleteCharacterConfirmModal({
  open,
  onOpenChange,
  isVariant,
  charName,
  onConfirm,
  pending = false,
}: Props) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !pending) onOpenChange(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, pending, onOpenChange])

  useEffect(() => {
    if (!open) return
    previousFocusRef.current = document.activeElement as HTMLElement | null
    const t = window.setTimeout(() => cancelRef.current?.focus(), 0)
    return () => {
      window.clearTimeout(t)
      queueMicrotask(() => previousFocusRef.current?.focus?.())
    }
  }, [open])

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

  if (!open) return null

  const noun = isVariant ? 'variant' : 'character'
  const title = isVariant ? 'Delete this variant?' : 'Delete this character?'

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center p-4"
      role="presentation"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close"
        disabled={pending}
        className="absolute inset-0 bg-foreground/45 backdrop-blur-[2px] transition-opacity disabled:pointer-events-none"
        onClick={() => !pending && onOpenChange(false)}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-md rounded-xl border border-border bg-card p-6 text-card-foreground shadow-[0_8px_32px_rgba(42,33,24,0.18)]"
      >
        <h2 id={titleId} className="font-serif text-xl font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          <span className="text-foreground">
            “{charName.length > 120 ? `${charName.slice(0, 117)}…` : charName}”
          </span>{' '}
          will be permanently removed.
          {!isVariant && (
            <> Any variants linked to this character will be deleted as well.</>
          )}{' '}
          This cannot be undone.
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
          <button
            ref={cancelRef}
            type="button"
            disabled={pending}
            onClick={() => onOpenChange(false)}
            className="rounded-lg border border-border bg-muted px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted/80 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={pending}
            aria-busy={pending}
            onClick={() => void onConfirm()}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-800 bg-red-950 px-4 py-2.5 text-sm font-medium text-red-400 transition-colors hover:bg-red-900 disabled:opacity-50"
          >
            {pending ? (
              <>
                <svg className="h-4 w-4 shrink-0 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden>
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                  />
                </svg>
                Deleting…
              </>
            ) : (
              <>Delete {noun}</>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
