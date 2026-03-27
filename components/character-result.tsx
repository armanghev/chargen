'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import {
  saveCharacterAction,
  type GenerateResult,
} from '@/app/(app)/projects/[id]/generate/actions'
import { useRouter } from 'next/navigation'

type Props = {
  result: GenerateResult
  projectId: string
}

export function CharacterResult({ result, projectId }: Props) {
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const router = useRouter()

  async function handleSave() {
    setSaving(true)
    try {
      await saveCharacterAction(projectId, {
        imageBase64: result.imageBase64,
        mimeType: result.mimeType,
        name: result.name,
        traits: result.traits,
        promptUsed: result.promptUsed,
        modelUsed: result.modelUsed,
      })
      toast.success('Character saved!')
      setSaved(true)
      router.prefetch(`/projects/${projectId}`)
    } catch {
      toast.error('Failed to save character')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative aspect-square rounded-xl overflow-hidden bg-neutral-800">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={result.imageUrl}
          alt={result.name}
          className="w-full h-full object-cover"
        />
      </div>

      <div>
        <h2 className="text-xl font-bold text-white">{result.name}</h2>
        <div className="flex flex-wrap gap-2 mt-2">
          {result.traits.map((t) => (
            <span
              key={t}
              className="px-2 py-0.5 bg-indigo-900/50 border border-indigo-700 text-indigo-300 rounded-full text-xs"
            >
              {t}
            </span>
          ))}
        </div>
        <p className="text-xs text-neutral-500 mt-3 line-clamp-3">
          {result.promptUsed}
        </p>
      </div>

      <button
        type="button"
        onClick={handleSave}
        disabled={saving || saved}
        className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors"
      >
        {saved ? 'Saved ✓' : saving ? 'Saving…' : 'Save to Project'}
      </button>
    </div>
  )
}
