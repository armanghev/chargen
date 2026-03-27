'use client'

import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { deleteCharacterAction } from '@/app/(app)/projects/[id]/characters/[charId]/actions'

type Props = {
  charId: string
  projectId: string
  imageUrl: string
  charName: string
}

export function CharacterActions({
  charId,
  projectId,
  imageUrl,
  charName,
}: Props) {
  const router = useRouter()
  const apiUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/api/characters/${charId}`

  async function copyApiUrl() {
    await navigator.clipboard.writeText(apiUrl)
    toast.success('API URL copied to clipboard')
  }

  async function handleDelete() {
    if (!confirm(`Delete "${charName}"? This cannot be undone.`)) return
    try {
      await deleteCharacterAction(charId, projectId)
      toast.success('Character deleted')
      router.push(`/projects/${projectId}`)
    } catch {
      toast.error('Failed to delete character')
    }
  }

  return (
    <div className="space-y-2">
      <a
        href={imageUrl}
        download={`${charName}.png`}
        className="flex items-center gap-2 w-full px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg text-sm font-medium transition-colors"
      >
        ↓ Download Image
      </a>
      <button
        type="button"
        onClick={copyApiUrl}
        className="flex items-center gap-2 w-full px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg text-sm font-medium transition-colors"
      >
        ⎘ Copy API URL
      </button>
      <a
        href={`/api/characters/${charId}/export`}
        className="flex items-center gap-2 w-full px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg text-sm font-medium transition-colors"
      >
        ⬇ Export Pack (.zip)
      </a>
      <button
        type="button"
        onClick={handleDelete}
        className="flex items-center gap-2 w-full px-4 py-2 bg-red-950 hover:bg-red-900 border border-red-800 text-red-400 rounded-lg text-sm font-medium transition-colors mt-4"
      >
        Delete Character
      </button>
    </div>
  )
}
