'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import {
  deleteCharacterAction,
  deleteVariantCharacterAction,
  removeBackgroundAction,
} from '@/app/(app)/projects/[id]/characters/[charId]/actions'
import { DeleteCharacterConfirmModal } from '@/components/delete-character-confirm-modal'

type Props = {
  charId: string
  projectId: string
  imageUrl: string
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
  imageUrl,
  charName,
  removeBgEnabled = false,
  isVariant = false,
  afterDeleteHref,
  deleteDisabled = false,
}: Props) {
  const router = useRouter()
  const [removingBg, setRemovingBg] = useState(false)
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
      router.push(afterDeleteHref ?? `/projects/${projectId}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : isVariant ? 'Failed to delete variant' : 'Failed to delete character')
    } finally {
      setDeleting(false)
    }
  }

  async function handleRemoveBackground() {
    setRemovingBg(true)
    try {
      await removeBackgroundAction(charId, projectId)
      toast.success('Background removed')
      router.refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to remove background')
    } finally {
      setRemovingBg(false)
    }
  }

  return (
    <>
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
          disabled={removingBg}
          className="flex items-center gap-2 w-full px-4 py-2 bg-muted hover:bg-muted/80 border border-border disabled:opacity-50 text-foreground rounded-lg text-sm font-medium transition-colors"
        >
          {removingBg ? (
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
        href={imageUrl}
        download={`${charName}.png`}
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
