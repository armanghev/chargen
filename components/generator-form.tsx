'use client'

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type RefObject,
} from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  generateSimpleAction,
  generateAdvancedAction,
  type GenerateResult,
  type ModelKey,
  type ReferenceImagePayload,
  type StyleKey,
} from '@/app/(app)/projects/[id]/actions'
import {
  DEFAULT_STYLE_KEY,
  STYLE_PRESETS,
  type CharacterStylePreset,
} from '@/lib/character-styles'
import { modelSupportsReferenceImages } from '@/lib/gemini'
import { dismiss, isDismissed } from '@/lib/onboarding-storage'
import { CharacterResult } from './character-result'

const MAX_REFERENCE_IMAGES = 3
/** Must match server `MAX_REFERENCE_BYTES` in projects/[id]/actions.ts */
const MAX_REFERENCE_FILE_BYTES = 2 * 1024 * 1024

type ReferenceItem = { id: string; file: File; previewUrl: string }

function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader()
    fr.onload = () => resolve(fr.result as string)
    fr.onerror = () => reject(fr.error)
    fr.readAsDataURL(file)
  })
}

async function referenceItemsToPayloads(
  items: ReferenceItem[]
): Promise<ReferenceImagePayload[]> {
  const out: ReferenceImagePayload[] = []
  for (const item of items) {
    const dataUrl = await readFileAsDataURL(item.file)
    const comma = dataUrl.indexOf(',')
    const dataBase64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
    const mimeType = item.file.type || 'image/jpeg'
    out.push({ mimeType, dataBase64 })
  }
  return out
}

const MODEL_OPTIONS: { key: ModelKey; label: string; description: string }[] = [
  { key: 'flash', label: 'Flash', description: 'Fast & cheap' },
  { key: 'standard', label: 'Standard', description: 'Balanced' },
  { key: 'pro', label: 'Pro', description: 'Highest quality' },
]

function GenerationStyleSection({
  idStyle,
  idCustomGenStyle,
  styleTab,
  setStyleTab,
  presetStyleKey,
  setPresetStyleKey,
  customStylePrompt,
  setCustomStylePrompt,
  advancedContext,
  /** Simple tab: only preset tiles, no custom style. */
  presetOnly = false,
}: {
  idStyle: string
  idCustomGenStyle: string
  styleTab: 'preset' | 'custom'
  setStyleTab: (v: 'preset' | 'custom') => void
  presetStyleKey: StyleKey
  setPresetStyleKey: (v: StyleKey) => void
  customStylePrompt: string
  setCustomStylePrompt: (v: string) => void
  /** Copy tailored for advanced (image prompt + style merge). */
  advancedContext?: boolean
  presetOnly?: boolean
}) {
  return (
    <div role="group" aria-labelledby={idStyle}>
      <p id={idStyle} className="block text-sm text-muted-foreground">
        Style
      </p>
      <p className="text-xs text-muted-foreground mb-1">
        {presetOnly
          ? 'Choose a preset look for the portrait.'
          : advancedContext
            ? 'Preset adds fixed rendering hints; Custom appends your style line to the image prompt above.'
            : 'Choose a preset look or describe a custom style for the portrait.'}
      </p>
      {!presetOnly && (
        <div className="flex rounded-lg border border-border bg-muted p-1 gap-0.5 sm:gap-1 mb-3">
          {(
            [
              { id: 'preset' as const, label: 'Preset' },
              { id: 'custom' as const, label: 'Custom' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStyleTab(opt.id)}
              className={`flex-1 min-h-10 rounded-md text-xs sm:text-sm font-medium transition-colors touch-manipulation ${
                styleTab === opt.id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {(presetOnly || styleTab === 'preset') ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {STYLE_PRESETS.map((s: CharacterStylePreset) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setPresetStyleKey(s.id)}
              className={`flex flex-col overflow-hidden rounded-lg border text-left transition-colors ${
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
      ) : (
        <div>
          <label
            htmlFor={idCustomGenStyle}
            className="block text-xs text-muted-foreground mb-1"
          >
            Style prompt{' '}
            <span className="normal-case font-normal text-muted-foreground/90">(required)</span>
          </label>
          <p className="text-xs text-muted-foreground mb-1">
            {advancedContext
              ? 'Appended to your image prompt. Describe the look (medium, lighting, era, brushwork).'
              : 'Describe the look (medium, lighting, era, brushwork). Appended to the generated image prompt.'}
          </p>
          <textarea
            id={idCustomGenStyle}
            value={customStylePrompt}
            onChange={(e) => setCustomStylePrompt(e.target.value)}
            rows={3}
            required
            aria-required
            className="w-full resize-none bg-input border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring/40"
            placeholder="e.g. Soft gouache, muted palette, overcast daylight…"
          />
        </div>
      )}
    </div>
  )
}

function ReferenceImagesBlock({
  references,
  fileInputRef,
  onPickFiles,
  onFilesChange,
  onRemove,
}: {
  references: ReferenceItem[]
  fileInputRef: RefObject<HTMLInputElement | null>
  onPickFiles: () => void
  onFilesChange: (e: ChangeEvent<HTMLInputElement>) => void
  onRemove: (id: string) => void
}) {
  return (
    <div className="space-y-2 pt-1">
      <div className="flex flex-wrap items-baseline justify-between">
        <span className="text-sm text-muted-foreground">
          Reference images{' '}
          <span className="text-muted-foreground/80 font-normal">(optional)</span>
        </span>
        <p className="text-xs text-muted-foreground">
          Up to 3 · max 2 MB each · References need Flash or Pro (not Standard)
        </p>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/webp,image/heic,image/heif"
        multiple
        className="hidden"
        onChange={onFilesChange}
      />
      <div className="flex flex-wrap items-center gap-2">
        {references.map((r, i) => (
          <div
            key={r.id}
            className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-card"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
            <img
              src={r.previewUrl}
              alt={
                r.file.name?.trim()
                  ? `Reference preview: ${r.file.name}`
                  : `Reference image ${i + 1}`
              }
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={() => onRemove(r.id)}
              className="absolute right-0 top-0 flex min-h-[44px] min-w-[44px] items-start justify-end p-1.5 text-xs text-white touch-manipulation hover:opacity-90"
              aria-label={`Remove reference ${r.file.name?.trim() || String(i + 1)}`}
            >
              <span className="flex h-5 w-5 items-center justify-center rounded bg-black/70 hover:bg-black/85">
                ×
              </span>
            </button>
          </div>
        ))}
        {references.length < MAX_REFERENCE_IMAGES && (
          <button
            type="button"
            onClick={onPickFiles}
            className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-lg border border-dashed border-border text-[10px] text-muted-foreground hover:border-muted-foreground/50 hover:text-foreground"
          >
            <span className="text-lg leading-none">+</span>
            Add
          </button>
        )}
      </div>
    </div>
  )
}

export function GeneratorForm({
  projectId,
  removeBgEnabled = false,
}: {
  projectId: string
  removeBgEnabled?: boolean
}) {
  const router = useRouter()
  const [mode, setMode] = useState<'simple' | 'advanced'>('simple')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<GenerateResult | null>(null)
  const [generateTabsTipVisible, setGenerateTabsTipVisible] = useState(false)

  const [description, setDescription] = useState('')
  const [imagePrompt, setImagePrompt] = useState('')
  const [charName, setCharName] = useState('')
  const [traits, setTraits] = useState<string[]>([])
  const [traitDraft, setTraitDraft] = useState('')
  const [modelKey, setModelKey] = useState<ModelKey>('flash')
  const [styleTab, setStyleTab] = useState<'preset' | 'custom'>('preset')
  const [presetStyleKey, setPresetStyleKey] = useState<StyleKey>(DEFAULT_STYLE_KEY)
  const [customStylePrompt, setCustomStylePrompt] = useState('')
  const [references, setReferences] = useState<ReferenceItem[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)
  const referencesRef = useRef(references)
  referencesRef.current = references

  const fid = useId()
  const idCharName = `${fid}-char-name`
  const idTraits = `${fid}-traits`
  const idModel = `${fid}-model`
  const idStyle = `${fid}-style`
  const idCustomGenStyle = `${fid}-custom-gen-style`

  useEffect(() => {
    return () => {
      for (const r of referencesRef.current) {
        URL.revokeObjectURL(r.previewUrl)
      }
    }
  }, [])

  useEffect(() => {
    setGenerateTabsTipVisible(!isDismissed('generateTabsTip'))
  }, [])

  function addReferenceFiles(fileList: FileList | null) {
    if (!fileList?.length) return
    const toAdd: ReferenceItem[] = []
    for (const file of Array.from(fileList)) {
      if (references.length + toAdd.length >= MAX_REFERENCE_IMAGES) {
        toast.error(`You can add at most ${MAX_REFERENCE_IMAGES} reference images`)
        break
      }
      if (!file.type.startsWith('image/')) {
        toast.error(`${file.name} is not a supported image`)
        continue
      }
      if (file.size > MAX_REFERENCE_FILE_BYTES) {
        toast.error(`${file.name} is too large (max 2 MB each)`)
        continue
      }
      toAdd.push({
        id: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
      })
    }
    if (!toAdd.length) return
    if (mode === 'advanced' && modelKey === 'standard') {
      setModelKey('flash')
      toast.message('Switched to Flash — reference images need Flash or Pro')
    }
    setReferences((prev) => [...prev, ...toAdd])
  }

  function removeReference(id: string) {
    setReferences((prev) => {
      const item = prev.find((x) => x.id === id)
      if (item) URL.revokeObjectURL(item.previewUrl)
      return prev.filter((x) => x.id !== id)
    })
  }

  async function handleGenerate() {
    setLoading(true)
    setResult(null)
    try {
      let res: GenerateResult
      const refPayloads =
        references.length > 0
          ? await referenceItemsToPayloads(references)
          : undefined
      if (mode === 'simple') {
        if (!description.trim()) {
          toast.error('Enter a description')
          return
        }
        res = await generateSimpleAction(
          projectId,
          description.trim(),
          refPayloads,
          'preset',
          presetStyleKey,
          undefined
        )
      } else {
        if (!imagePrompt.trim() || !charName.trim()) {
          toast.error('Prompt and name are required')
          return
        }
        if (styleTab === 'custom' && !customStylePrompt.trim()) {
          toast.error('Enter a custom style prompt')
          return
        }
        if (
          refPayloads?.length &&
          !modelSupportsReferenceImages(modelKey)
        ) {
          toast.error('Reference images require Flash or Pro')
          return
        }
        const traitsRaw = [...traits, traitDraft.trim()]
          .filter(Boolean)
          .join(',')
        res = await generateAdvancedAction(
          projectId,
          imagePrompt.trim(),
          charName.trim(),
          traitsRaw,
          modelKey,
          refPayloads,
          styleTab,
          styleTab === 'preset' ? presetStyleKey : undefined,
          styleTab === 'custom' ? customStylePrompt : undefined
        )
      }
      setResult(res)
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Generation failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section
      id="project-generation-composer"
      className="sticky bottom-0 z-10 scroll-mt-24 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-backdrop-filter:bg-background/85"
      aria-label="Generate character"
    >
      {result && (
        <div className="max-h-[min(40vh,420px)] overflow-y-auto border-b border-border px-3 py-3">
          <CharacterResult
            result={result}
            projectId={projectId}
            removeBgEnabled={removeBgEnabled}
            onImageUrlUpdated={(url) =>
              setResult((r) => (r ? { ...r, imageUrl: url } : null))
            }
          />
        </div>
      )}

      <div className="space-y-3 px-3 py-3">
        {generateTabsTipVisible && (
          <div
            className="rounded-lg border border-border bg-card/90 px-4 py-3 text-sm text-muted-foreground shadow-sm"
            role="region"
            aria-live="polite"
            aria-label="About Simple and Advanced modes"
          >
            <p className="text-foreground/95">
              <span className="font-medium text-foreground">Simple</span> uses one
              short description and a preset style—we fill in the rest.{' '}
              <span className="font-medium text-foreground">Advanced</span> gives
              you the full image prompt, preset or custom style, model choice, name,
              traits, and optional reference images.
            </p>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  dismiss('generateTabsTip')
                  setGenerateTabsTipVisible(false)
                }}
                className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Got it
              </button>
            </div>
          </div>
        )}

        <div className="flex bg-muted rounded-lg p-1 gap-1 border border-border">
          {(['simple', 'advanced'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`flex-1 min-h-11 py-2 rounded-md text-sm font-medium transition-colors capitalize touch-manipulation ${
                mode === m
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <div>
          <label
            htmlFor="project-generation-prompt"
            className="block text-sm text-muted-foreground mb-1"
          >
            {mode === 'simple' ? 'Describe your character' : 'Image prompt'}
          </label>
          {mode === 'simple' ? (
            <textarea
              id="project-generation-prompt"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="w-full bg-input border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring/40 resize-none"
              placeholder="A stoic elven archer with a mysterious past..."
            />
          ) : (
            <textarea
              id="project-generation-prompt"
              value={imagePrompt}
              onChange={(e) => setImagePrompt(e.target.value)}
              rows={4}
              className="w-full bg-input border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring/40 resize-none"
              placeholder="Detailed portrait prompt..."
            />
          )}
        </div>

        <details className="group rounded-lg border border-border bg-muted/40 px-3 py-2 open:bg-muted/60">
          <summary className="cursor-pointer select-none text-sm font-medium text-foreground">
            Style, references, and more options
          </summary>
          <div className="mt-3 space-y-4 pb-1">
            {mode === 'simple' ? (
              <GenerationStyleSection
                idStyle={idStyle}
                idCustomGenStyle={idCustomGenStyle}
                styleTab={styleTab}
                setStyleTab={setStyleTab}
                presetStyleKey={presetStyleKey}
                setPresetStyleKey={setPresetStyleKey}
                customStylePrompt={customStylePrompt}
                setCustomStylePrompt={setCustomStylePrompt}
                presetOnly
              />
            ) : (
              <div className="space-y-4">
                <GenerationStyleSection
                  idStyle={idStyle}
                  idCustomGenStyle={idCustomGenStyle}
                  styleTab={styleTab}
                  setStyleTab={setStyleTab}
                  presetStyleKey={presetStyleKey}
                  setPresetStyleKey={setPresetStyleKey}
                  customStylePrompt={customStylePrompt}
                  setCustomStylePrompt={setCustomStylePrompt}
                  advancedContext
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={idCharName}
                      className="block text-sm text-muted-foreground mb-1"
                    >
                      Name
                    </label>
                    <input
                      id={idCharName}
                      value={charName}
                      onChange={(e) => setCharName(e.target.value)}
                      className="h-[42px] min-h-[42px] w-full bg-input border border-border rounded-lg px-3 py-1.5 text-foreground text-sm placeholder:text-foreground/40 focus:outline-none focus:ring-2 focus:ring-ring/40"
                      placeholder="Aria Voss"
                    />
                  </div>
                  <div className="min-w-0">
                    <label
                      htmlFor={idTraits}
                      className="block text-sm text-muted-foreground mb-1"
                    >
                      Traits
                    </label>
                    <div className="flex min-h-[42px] w-full flex-wrap items-center gap-1.5 rounded-lg border border-border bg-input px-2 py-1.5 text-sm focus-within:ring-2 focus-within:ring-ring/40">
                      {traits.map((t, i) => (
                        <span
                          key={`${i}-${t}`}
                          className="inline-flex max-w-full items-center gap-0.5 rounded-full border border-border bg-muted/80 pl-2.5 pr-1 py-0.5 text-foreground"
                        >
                          <span className="max-w-[200px] truncate" title={t}>
                            {t}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setTraits((prev) => prev.filter((_, j) => j !== i))
                            }
                            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-background hover:text-foreground -m-2 p-2"
                            aria-label={`Remove trait ${t}`}
                          >
                            <span className="flex h-5 w-5 items-center justify-center" aria-hidden>
                              ×
                            </span>
                          </button>
                        </span>
                      ))}
                      <input
                        id={idTraits}
                        value={traitDraft}
                        onChange={(e) => {
                          const v = e.target.value
                          if (!v.includes(',')) {
                            setTraitDraft(v)
                            return
                          }
                          const parts = v.split(',')
                          const last = parts.pop() ?? ''
                          setTraits((prev) => {
                            const next = [...prev]
                            for (const p of parts) {
                              const piece = p.trim()
                              if (piece) next.push(piece)
                            }
                            return next
                          })
                          setTraitDraft(last)
                        }}
                        onKeyDown={(e) => {
                          if (e.nativeEvent.isComposing) return
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            const t = traitDraft.trim()
                            if (!t) return
                            setTraits((prev) => [...prev, t])
                            setTraitDraft('')
                            return
                          }
                          if (e.key === 'Backspace' && !traitDraft && traits.length > 0) {
                            e.preventDefault()
                            setTraits((prev) => prev.slice(0, -1))
                          }
                        }}
                        className="min-w-[10ch] flex-1 bg-transparent py-1 text-foreground outline-none placeholder:text-foreground/40"
                        placeholder={
                          traits.length ? 'Add another…' : 'Type a trait, Enter or comma'
                        }
                      />
                    </div>
                  </div>
                </div>
                <div role="group" aria-labelledby={idModel}>
                  <p id={idModel} className="block text-sm text-muted-foreground mb-1">
                    Model
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {MODEL_OPTIONS.map((m) => (
                      <button
                        key={m.key}
                        type="button"
                        disabled={
                          references.length > 0 &&
                          !modelSupportsReferenceImages(m.key)
                        }
                        title={
                          references.length > 0 &&
                          !modelSupportsReferenceImages(m.key)
                            ? 'Reference images work with Flash or Pro only'
                            : undefined
                        }
                        onClick={() => setModelKey(m.key)}
                        className={`p-2 rounded-lg border text-left transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                          modelKey === m.key
                            ? 'border-primary bg-primary/10'
                            : 'border-border hover:border-muted-foreground/40'
                        }`}
                      >
                        <div className="text-sm font-medium text-foreground">
                          {m.label}
                        </div>
                        <div className="text-xs text-muted-foreground">{m.description}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <ReferenceImagesBlock
              references={references}
              fileInputRef={fileInputRef}
              onPickFiles={() => fileInputRef.current?.click()}
              onFilesChange={(e) => {
                addReferenceFiles(e.target.files)
                e.target.value = ''
              }}
              onRemove={removeReference}
            />
          </div>
        </details>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading}
          aria-busy={loading}
          className="w-full py-3 bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <svg
                className="animate-spin w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden
              >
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
              Generating…
            </>
          ) : (
            'Generate Character'
          )}
        </button>
      </div>
    </section>
  )
}
