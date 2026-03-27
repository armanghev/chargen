'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import {
  createCharacterVariantAction,
  type ModelKey,
} from '@/app/(app)/projects/[id]/characters/[charId]/actions'

const MODEL_OPTIONS: { key: ModelKey; label: string; description: string }[] = [
  { key: 'flash', label: 'Flash', description: 'Fast & cheap' },
  { key: 'pro', label: 'Pro', description: 'Highest quality' },
]

export function CharacterVariantForm({
  charId,
  projectId,
  disabled = false,
}: {
  charId: string
  projectId: string
  /** When true, form is inactive (e.g. portrait carousel is mid-transition). */
  disabled?: boolean
}) {
  const router = useRouter()
  const [instruction, setInstruction] = useState('')
  const [modelKey, setModelKey] = useState<ModelKey>('flash')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (disabled) return
    if (!instruction.trim()) {
      toast.error('Describe the changes you want')
      return
    }
    setLoading(true)
    try {
      const result = await createCharacterVariantAction(
        charId,
        projectId,
        instruction,
        modelKey
      )
      toast.success('Variant created')
      router.push(`/projects/${projectId}/characters/${result.characterId}`)
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create variant')
    } finally {
      setLoading(false)
    }
  }

  const formLocked = loading || disabled

  return (
    <form onSubmit={handleSubmit} className={`space-y-4 ${disabled && !loading ? 'opacity-60' : ''}`}>
      <div>
        <label
          htmlFor="variant-instruction"
          className="block text-xs text-muted-foreground uppercase tracking-wide mb-2"
        >
          New variant
        </label>
        <p className="text-sm text-muted-foreground mb-2">
          Describe how the portrait should change. The model uses this image as the starting
          point and applies your edits while keeping the same character identity.
        </p>
        <textarea
          id="variant-instruction"
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          rows={4}
          placeholder="e.g. Winter coat and scarf, soft snowfall, blue hour lighting…"
          className="w-full resize-none px-3 py-2 bg-input border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-ring/40"
          disabled={formLocked}
        />
      </div>

      <div>
        <span className="block text-xs text-muted-foreground uppercase tracking-wide mb-2">
          Model
        </span>
        <p className="text-xs text-muted-foreground mb-2">
          Variants send your current portrait as a reference image — Flash or Pro only.
        </p>
        <div className="flex flex-wrap gap-2">
          {MODEL_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setModelKey(opt.key)}
              disabled={formLocked}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                modelKey === opt.key
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground'
              }`}
            >
              <span className="block">{opt.label}</span>
              <span className="block text-[10px] font-normal opacity-80">
                {opt.description}
              </span>
            </button>
          ))}
        </div>
      </div>

      <button
        type="submit"
        disabled={formLocked}
        className="w-full px-4 py-2.5 bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:pointer-events-none text-primary-foreground rounded-lg text-sm font-medium transition-colors"
      >
        {loading ? 'Generating variant…' : disabled ? 'Switch portrait first…' : 'Generate variant'}
      </button>
    </form>
  )
}
