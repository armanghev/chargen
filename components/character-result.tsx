'use client'

import { useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import type { GenerateResult } from '@/app/(app)/projects/[id]/generate/actions'
import { removeBackgroundAction } from '@/app/(app)/projects/[id]/characters/[charId]/actions'

type Props = {
  result: GenerateResult
  projectId: string
  removeBgEnabled?: boolean
  /** Keeps the generate preview in sync after remove.bg replaces the image. */
  onImageUrlUpdated?: (url: string) => void
}

export function CharacterResult({
  result,
  projectId,
  removeBgEnabled = false,
  onImageUrlUpdated,
}: Props) {
  const router = useRouter()
  const [removingBg, setRemovingBg] = useState(false)

  async function handleRemoveBackground() {
    setRemovingBg(true)
    try {
      const { imageUrl } = await removeBackgroundAction(
        result.characterId,
        projectId
      )
      onImageUrlUpdated?.(imageUrl)
      toast.success('Background removed')
      router.refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to remove background')
    } finally {
      setRemovingBg(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative aspect-square rounded-xl overflow-hidden bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={result.imageUrl}
          alt={result.name}
          className="w-full h-full object-cover"
        />
      </div>

      <div>
        <h2 className="text-xl font-bold text-foreground">{result.name}</h2>
        <div className="flex flex-wrap gap-2 mt-2">
          {result.traits.map((t) => (
            <span
              key={t}
              className="px-2 py-0.5 bg-primary/10 border border-primary/35 text-foreground rounded-full text-xs"
            >
              {t}
            </span>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-3 line-clamp-3">
          {result.promptUsed}
        </p>
      </div>

      <p className="text-sm text-primary">Saved to this project.</p>

      {removeBgEnabled && (
        <button
          type="button"
          onClick={handleRemoveBackground}
          disabled={removingBg}
          className="block w-full py-2 bg-muted hover:bg-muted/80 border border-border disabled:opacity-50 text-foreground rounded-lg text-sm font-medium text-center transition-colors"
        >
          {removingBg ? 'Removing background…' : '◇ Remove background'}
        </button>
      )}

      <Link
        href={`/projects/${projectId}/characters/${result.characterId}`}
        className="block w-full py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-sm font-medium text-center transition-colors"
      >
        Open character
      </Link>
    </div>
  )
}
