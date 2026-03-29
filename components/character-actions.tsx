'use client'

import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import {
  commitRemoveBackgroundAction,
  deleteCharacterAction,
  deleteVariantCharacterAction,
  previewRemoveBackgroundAction,
} from '@/app/(app)/dashboard/[id]/characters/[charId]/actions'
import { DeleteCharacterConfirmModal } from '@/components/delete-character-confirm-modal'
import { RemoveBackgroundConfirmModal } from '@/components/remove-background-confirm-modal'

type Props = {
  charId: string
  projectId: string
  charName: string
  removeBgEnabled?: boolean
  /** When true, copy and navigation after delete target variants */
  isVariant?: boolean
  /** Defaults to project root; use parent character URL to stay in the same family */
  afterDeleteHref?: string
  /** When true, delete is blocked (e.g. portrait carousel is mid-transition). */
  deleteDisabled?: boolean
}

export function CharacterActions({
  charId,
  projectId,
  charName,
  removeBgEnabled = false,
  isVariant = false,
  afterDeleteHref,
  deleteDisabled = false,
}: Props) {
  const router = useRouter()
  const removeBgModalOpenRef = useRef(false)
  const [removeBgModalOpen, setRemoveBgModalOpen] = useState(false)
  const [removeBgPreviewBase64, setRemoveBgPreviewBase64] = useState<string | null>(null)
  const [removeBgPreviewLoading, setRemoveBgPreviewLoading] = useState(false)
  const [removeBgCommitting, setRemoveBgCommitting] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const apiUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/api/characters/${charId}`

  async function copyApiUrl() {
    await navigator.clipboard.writeText(apiUrl)
    toast.success('API URL copied to clipboard')
  }

  async function confirmDelete() {
    setDeleting(true)
    try {
      if (isVariant) {
        await deleteVariantCharacterAction(charId, projectId)
      } else {
        await deleteCharacterAction(charId, projectId)
      }
      setDeleteModalOpen(false)
      toast.success(isVariant ? 'Variant deleted' : 'Character deleted')
      router.push(afterDeleteHref ?? `/dashboard/${projectId}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : isVariant ? 'Failed to delete variant' : 'Failed to delete character')
    } finally {
      setDeleting(false)
    }
  }

  async function handleRemoveBackground() {
    removeBgModalOpenRef.current = true
    setRemoveBgModalOpen(true)
    setRemoveBgPreviewBase64(null)
    setRemoveBgPreviewLoading(true)
    try {
      const { pngBase64 } = await previewRemoveBackgroundAction(charId, projectId)
      if (removeBgModalOpenRef.current) {
        setRemoveBgPreviewBase64(pngBase64)
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to remove background')
      removeBgModalOpenRef.current = false
      setRemoveBgModalOpen(false)
    } finally {
      if (removeBgModalOpenRef.current) {
        setRemoveBgPreviewLoading(false)
      }
    }
  }

  function onRemoveBgModalOpenChange(open: boolean) {
    if (!open && removeBgCommitting) return
    if (open) {
      removeBgModalOpenRef.current = true
    } else {
      removeBgModalOpenRef.current = false
      setRemoveBgPreviewBase64(null)
      setRemoveBgPreviewLoading(false)
    }
    setRemoveBgModalOpen(open)
  }

  async function confirmRemoveBackground() {
    if (!removeBgPreviewBase64) return
    setRemoveBgCommitting(true)
    try {
      await commitRemoveBackgroundAction(charId, projectId, removeBgPreviewBase64)
      toast.success('Background removed')
      removeBgModalOpenRef.current = false
      setRemoveBgModalOpen(false)
      setRemoveBgPreviewBase64(null)
      router.refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to save image')
    } finally {
      setRemoveBgCommitting(false)
    }
  }

  return (
    <>
      <RemoveBackgroundConfirmModal
        open={removeBgModalOpen}
        onOpenChange={onRemoveBgModalOpenChange}
        previewDataUrl={
          removeBgPreviewBase64 ? `data:image/png;base64,${removeBgPreviewBase64}` : null
        }
        previewPending={removeBgPreviewLoading}
        commitPending={removeBgCommitting}
        onConfirm={confirmRemoveBackground}
      />
      <DeleteCharacterConfirmModal
        open={deleteModalOpen}
        onOpenChange={setDeleteModalOpen}
        isVariant={isVariant}
        charName={charName}
        onConfirm={confirmDelete}
        pending={deleting}
      />
    <div className="space-y-2">
      {removeBgEnabled && (
        <button
          type="button"
          onClick={handleRemoveBackground}
          disabled={removeBgPreviewLoading || removeBgCommitting}
          className="flex items-center gap-2 w-full px-4 py-2 bg-muted hover:bg-muted/80 border border-border disabled:opacity-50 text-foreground rounded-lg text-sm font-medium transition-colors"
        >
          {removeBgPreviewLoading || removeBgCommitting ? (
            <>
              <svg className="animate-spin w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24">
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
            </>
          ) : (
            <>◇ Remove background</>
          )}
        </button>
      )}
      <a
        href={`/api/characters/${charId}/download`}
        className="flex items-center gap-2 w-full px-4 py-2 bg-muted hover:bg-muted/80 border border-border text-foreground rounded-lg text-sm font-medium transition-colors"
      >
        ↓ Download Image
      </a>
      <button
        type="button"
        onClick={copyApiUrl}
        className="flex items-center gap-2 w-full px-4 py-2 bg-muted hover:bg-muted/80 border border-border text-foreground rounded-lg text-sm font-medium transition-colors"
      >
        ⎘ Copy API URL
      </button>
      <a
        href={`/api/characters/${charId}/export`}
        className="flex items-center gap-2 w-full px-4 py-2 bg-muted hover:bg-muted/80 border border-border text-foreground rounded-lg text-sm font-medium transition-colors"
      >
        ⬇ Export Pack (.zip)
      </a>
      <button
        type="button"
        onClick={() => setDeleteModalOpen(true)}
        disabled={deleteDisabled}
        title={deleteDisabled ? 'Wait for the portrait transition to finish' : undefined}
        className="flex items-center gap-2 w-full px-4 py-2 bg-red-950 hover:bg-red-900 border border-red-800 text-red-400 rounded-lg text-sm font-medium transition-colors mt-4 disabled:opacity-50 disabled:pointer-events-none"
      >
        {isVariant ? 'Delete variant' : 'Delete character'}
      </button>
    </div>
    </>
  )
}
