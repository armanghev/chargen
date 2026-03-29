'use client'

import { useEffect, useId, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import {
  createCharacterVariantAction,
  type ModelKey,
} from '@/app/(app)/dashboard/[id]/characters/[charId]/actions'
import {
  STYLE_PRESETS,
  getStylePreset,
  type CharacterStylePreset,
  type StyleKey,
} from '@/lib/character-styles'
import {
  DEFAULT_ASPECT_RATIO_ID,
  listAspectRatiosForModel,
  type AspectRatioId,
} from '@/lib/gemini'

const MODEL_OPTIONS: { key: ModelKey; label: string; description: string }[] = [
  { key: 'flash', label: 'Flash', description: 'Fast & cheap' },
  { key: 'pro', label: 'Pro', description: 'Highest quality' },
]

type StyleTab = 'same' | 'preset' | 'custom'

export function CharacterVariantForm({
  charId,
  projectId,
  defaultStyleKey,
  disabled = false,
}: {
  charId: string
  projectId: string
  /** Style of the portrait you are branching from; updates when you switch the carousel. */
  defaultStyleKey: StyleKey
  /** When true, form is inactive (e.g. portrait carousel is mid-transition). */
  disabled?: boolean
}) {
  const router = useRouter()
  const styleTabGroupId = useId()
  const styleGridId = useId()
  const customStyleId = useId()
  const changesId = useId()

  const [instruction, setInstruction] = useState('')
  const [customStylePrompt, setCustomStylePrompt] = useState('')
  const [modelKey, setModelKey] = useState<ModelKey>('flash')
  const [aspectRatioId, setAspectRatioId] = useState<AspectRatioId>(
    DEFAULT_ASPECT_RATIO_ID
  )
  const [styleTab, setStyleTab] = useState<StyleTab>('same')
  const [presetStyleKey, setPresetStyleKey] = useState<StyleKey>(defaultStyleKey)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setPresetStyleKey(defaultStyleKey)
  }, [defaultStyleKey])

  useEffect(() => {
    setAspectRatioId((current) => {
      const allowed = listAspectRatiosForModel(modelKey)
      if (allowed.includes(current)) return current
      return allowed[0] ?? DEFAULT_ASPECT_RATIO_ID
    })
  }, [modelKey])

  const samePreset = getStylePreset(defaultStyleKey)
  const changesRequired = styleTab === 'same'

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (disabled) return
    if (changesRequired && !instruction.trim()) {
      toast.error('Describe the changes you want for this variant')
      return
    }
    setLoading(true)
    try {
      const styleKeyRaw =
        styleTab === 'custom' ? undefined : styleTab === 'same' ? defaultStyleKey : presetStyleKey

      const result = await createCharacterVariantAction(
        charId,
        projectId,
        instruction,
        modelKey,
        styleTab,
        styleKeyRaw,
        styleTab === 'custom' ? customStylePrompt : undefined,
        aspectRatioId
      )
      toast.success('Variant created')
      router.push(`/dashboard/${projectId}/characters/${result.characterId}`)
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
      <div role="group" aria-labelledby={styleTabGroupId}>
        <span
          id={styleTabGroupId}
          className="block text-xs text-muted-foreground uppercase tracking-wide mb-2"
        >
          Output style
        </span>
        <div className="flex rounded-lg border border-border bg-muted p-1 gap-0.5 sm:gap-1 mb-3">
          {(
            [
              { id: 'same' as const, label: 'Same' },
              { id: 'preset' as const, label: 'Preset' },
              { id: 'custom' as const, label: 'Custom' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={formLocked}
              onClick={() => setStyleTab(opt.id)}
              className={`flex-1 min-h-10 rounded-md text-xs sm:text-sm font-medium transition-colors touch-manipulation px-1 ${
                styleTab === opt.id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {styleTab === 'same' && (
          <div className="rounded-lg border border-border bg-card/60 px-3 py-2.5 text-sm text-foreground/90">
            <span className="text-muted-foreground">Keep this portrait&apos;s look: </span>
            <span className="font-medium">{samePreset.label}</span>
            <span className="text-muted-foreground"> — {samePreset.description}</span>
          </div>
        )}

        {styleTab === 'preset' && (
          <div role="group" aria-labelledby={styleGridId}>
            <p id={styleGridId} className="sr-only">
              Choose a style preset
            </p>
            <p className="text-xs text-muted-foreground mb-2">
              Pick a preset. The reference image still controls character identity.
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {STYLE_PRESETS.map((s: CharacterStylePreset) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setPresetStyleKey(s.id)}
                  disabled={formLocked}
                  className={`flex flex-col overflow-hidden rounded-lg border text-left transition-colors disabled:opacity-50 ${
                    presetStyleKey === s.id
                      ? 'border-primary bg-primary/10 ring-1 ring-primary/30'
                      : 'border-border hover:border-muted-foreground/40'
                  }`}
                >
                  <span className="relative aspect-4/3 w-full bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element -- static previews from public/ */}
                    <img
                      src={s.previewSrc}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </span>
                  <span className="px-2 py-1.5">
                    <span className="block text-sm font-medium text-foreground">{s.label}</span>
                    <span className="line-clamp-2 text-xs text-muted-foreground">{s.description}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {styleTab === 'custom' && (
          <div>
            <label
              htmlFor={customStyleId}
              className="block text-xs text-muted-foreground uppercase tracking-wide mb-1"
            >
              Style prompt{' '}
              <span className="normal-case font-normal text-muted-foreground/90">(optional)</span>
            </label>
            <p className="text-xs text-muted-foreground mb-2">
              Describe the visual style (medium, lighting, brushwork, era, etc.). Leave empty to
              rely on the variant prompt below only.
            </p>
            <textarea
              id={customStyleId}
              value={customStylePrompt}
              onChange={(e) => setCustomStylePrompt(e.target.value)}
              rows={3}
              placeholder="e.g. 1970s oil study, loose brushwork, warm tungsten key…"
              className="w-full resize-none px-3 py-2 bg-input border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-ring/40"
              disabled={formLocked}
            />
          </div>
        )}
      </div>

      <div>
        <label
          htmlFor={changesId}
          className="block text-xs text-muted-foreground uppercase tracking-wide mb-2"
        >
          Variant prompt{' '}
          {changesRequired ? (
            <span className="normal-case text-destructive font-medium">(required)</span>
          ) : (
            <span className="normal-case font-normal text-muted-foreground/90">(optional)</span>
          )}
        </label>
        <p className="text-sm text-muted-foreground mb-2">
          {changesRequired
            ? 'Describe what should change while keeping the same art style as this portrait.'
            : 'Describe edits to pose, wardrobe, lighting, mood, etc., or leave empty when only changing output style.'}
        </p>
        <textarea
          id={changesId}
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          rows={changesRequired ? 4 : 3}
          placeholder={
            changesRequired
              ? 'e.g. Add a wool scarf, colder palette, looking slightly to the left…'
              : 'Optional — e.g. winter coat, golden hour, gentle smile…'
          }
          className="w-full resize-none px-3 py-2 bg-input border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-ring/40"
          disabled={formLocked}
          required={changesRequired}
          aria-required={changesRequired}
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

      <div>
        <span
          id={`${styleTabGroupId}-aspect`}
          className="block text-xs text-muted-foreground uppercase tracking-wide mb-2"
        >
          Output aspect ratio
        </span>
        <div
          role="group"
          aria-labelledby={`${styleTabGroupId}-aspect`}
          className="flex flex-wrap gap-1.5"
        >
          {listAspectRatiosForModel(modelKey).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setAspectRatioId(r)}
              disabled={formLocked}
              className={`min-h-9 rounded-lg border px-2.5 py-1.5 text-xs font-medium tabular-nums transition-colors touch-manipulation ${
                aspectRatioId === r
                  ? 'border-primary bg-primary/10 text-foreground ring-1 ring-primary/25'
                  : 'border-border bg-muted/60 text-muted-foreground hover:border-muted-foreground/40 hover:text-foreground'
              }`}
            >
              {r}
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
