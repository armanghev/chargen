'use client'

import { useEffect, useId, useRef } from 'react'

import { getFocusableIn } from '@/lib/focus-trap'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** PNG data URL for preview (transparent areas visible on checkerboard) */
  previewDataUrl: string | null
  onConfirm: () => Promise<void>
  /** remove.bg / network preview in flight */
  previewPending?: boolean
  /** Commit upload in flight */
  commitPending?: boolean
}

export function RemoveBackgroundConfirmModal({
  open,
  onOpenChange,
  previewDataUrl,
  onConfirm,
  previewPending = false,
  commitPending = false,
}: Props) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  /** Only block dismiss while saving; preview step can be cancelled (e.g. slow API). */
  const commitLocked = commitPending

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
      if (e.key === 'Escape' && !commitLocked) onOpenChange(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, commitLocked, onOpenChange])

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

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center p-4"
      role="presentation"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close"
        disabled={commitLocked}
        className="absolute inset-0 bg-foreground/45 backdrop-blur-[2px] transition-opacity disabled:pointer-events-none"
        onClick={() => !commitLocked && onOpenChange(false)}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-lg rounded-xl border border-border bg-card p-6 text-card-foreground shadow-[0_8px_32px_rgba(42,33,24,0.18)]"
      >
        <h2
          id={titleId}
          className="font-serif text-xl font-semibold tracking-tight text-foreground"
        >
          Background removed
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Preview the result. Replace the portrait with this image, or cancel to keep the current one.
        </p>

        <div
          className="mt-4 aspect-square w-full max-h-[min(55vh,28rem)] mx-auto rounded-lg overflow-hidden border border-border shadow-inner"
          style={{
            backgroundImage:
              'linear-gradient(45deg, #2a2a2a 25%, transparent 25%), linear-gradient(-45deg, #2a2a2a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #2a2a2a 75%), linear-gradient(-45deg, transparent 75%, #2a2a2a 75%)',
            backgroundSize: '16px 16px',
            backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
            backgroundColor: '#1a1a1a',
          }}
        >
          {previewPending ? (
            <div
              className="w-full h-full flex flex-col items-center justify-center gap-3 text-muted-foreground text-sm"
              role="status"
              aria-live="polite"
            >
              <svg className="h-8 w-8 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden>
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
              Removing background…
            </div>
          ) : previewDataUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={previewDataUrl}
              alt="Portrait with background removed"
              className="w-full h-full object-contain"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-sm text-muted-foreground">
              No preview
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
          <button
            ref={cancelRef}
            type="button"
            disabled={commitLocked}
            onClick={() => onOpenChange(false)}
            className="rounded-lg border border-border bg-muted px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted/80 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={commitLocked || !previewDataUrl || previewPending}
            aria-busy={commitPending}
            onClick={() => void onConfirm()}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-primary/50 bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            {commitPending ? (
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
                Saving…
              </>
            ) : (
              <>Use this image</>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
