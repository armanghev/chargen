'use client'

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type MutableRefObject,
} from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ChevronDown, Plus, Sparkles } from 'lucide-react'
import {
  enhancePromptAction,
  generateSimpleAction,
  generateAdvancedAction,
  type ModelKey,
  type ReferenceImagePayload,
  type StyleKey,
} from '@/app/(app)/dashboard/[id]/actions'
import {
  DEFAULT_STYLE_KEY,
  STYLE_PRESETS,
  type CharacterStylePreset,
} from '@/lib/character-styles'
import {
  DEFAULT_ASPECT_RATIO_ID,
  listAspectRatiosForModel,
  modelSupportsReferenceImages,
  type AspectRatioId,
} from '@/lib/gemini'
import { useProjectGeneration } from '@/components/project-generation-context'
import {
  PROJECTS_SIDEBAR_WIDTH_COLLAPSED,
  PROJECTS_SIDEBAR_WIDTH_EXPANDED,
  PROJECTS_SIDEBAR_WIDTH_TRANSITION,
  useProjectsSidebarOptional,
} from '@/components/projects-sidebar-context'

const MAX_REFERENCE_IMAGES = 3
/** Must match server `MAX_REFERENCE_BYTES` in dashboard/[id]/actions.ts */
const MAX_REFERENCE_FILE_BYTES = 2 * 1024 * 1024

/** ~min-h-10 (2.5rem); keep in sync with textarea min-height class */
const PROMPT_TEXTAREA_MIN_PX = 40
/** Cap growth so the fixed composer does not cover the whole viewport */
const PROMPT_TEXTAREA_MAX_PX = 320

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

type PopoverId = 'project' | 'model' | 'aspect' | 'style' | 'refs' | 'character'

function useClosePopoverOnOutsidePointer(
  openPopover: PopoverId | null,
  anchorRefs: MutableRefObject<Record<PopoverId, HTMLDivElement | null>>,
  onClose: () => void
) {
  useEffect(() => {
    if (!openPopover) return
    const fn = (e: Event) => {
      const target = e.target
      if (!(target instanceof Node)) return
      const shell = anchorRefs.current[openPopover]
      if (shell?.contains(target)) return
      onClose()
    }
    document.addEventListener('pointerdown', fn, true)
    return () => document.removeEventListener('pointerdown', fn, true)
  }, [openPopover, anchorRefs, onClose])
}

function PillButton({
  children,
  onClick,
  active,
  'aria-expanded': ariaExpanded,
  'aria-haspopup': ariaHaspopup,
  id,
}: {
  children: React.ReactNode
  onClick: () => void
  active?: boolean
  'aria-expanded'?: boolean
  'aria-haspopup'?: boolean
  id?: string
}) {
  return (
    <button
      type="button"
      id={id}
      onClick={onClick}
      aria-expanded={ariaExpanded}
      aria-haspopup={ariaHaspopup}
      className={`inline-flex max-w-[11rem] shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors touch-manipulation ${
        active
          ? 'border-primary bg-primary/10 text-foreground ring-1 ring-primary/25'
          : 'border-border bg-muted/80 text-foreground hover:border-muted-foreground/40 hover:bg-muted'
      }`}
    >
      {children}
    </button>
  )
}

export function GeneratorForm({
  projectId,
  projectOptions,
}: {
  projectId: string
  /** When multiple projects (e.g. all-characters view), user picks where new rows are saved */
  projectOptions?: { id: string; name: string }[]
}) {
  const router = useRouter()
  const { setGenerating } = useProjectGeneration()
  const projectsSidebar = useProjectsSidebarOptional()
  const sidebarSpacerClass = projectsSidebar?.collapsed
    ? PROJECTS_SIDEBAR_WIDTH_COLLAPSED
    : PROJECTS_SIDEBAR_WIDTH_EXPANDED
  const [loading, setLoading] = useState(false)
  const [targetProjectId, setTargetProjectId] = useState(projectId)

  const [prompt, setPrompt] = useState('')
  const [charName, setCharName] = useState('')
  const [traits, setTraits] = useState<string[]>([])
  const [traitDraft, setTraitDraft] = useState('')
  const [modelKey, setModelKey] = useState<ModelKey>('flash')
  const [aspectRatioId, setAspectRatioId] = useState<AspectRatioId>(
    DEFAULT_ASPECT_RATIO_ID
  )
  const [styleTab, setStyleTab] = useState<'preset' | 'custom'>('preset')
  const [presetStyleKey, setPresetStyleKey] = useState<StyleKey>(DEFAULT_STYLE_KEY)
  const [customStylePrompt, setCustomStylePrompt] = useState('')
  const [references, setReferences] = useState<ReferenceItem[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)
  const promptTextareaRef = useRef<HTMLTextAreaElement>(null)
  const referencesRef = useRef(references)
  referencesRef.current = references

  const [openPopover, setOpenPopover] = useState<PopoverId | null>(null)
  const enhanceDialogRef = useRef<HTMLDialogElement>(null)
  const [enhanceDraft, setEnhanceDraft] = useState<string | null>(null)
  const [enhanceLoading, setEnhanceLoading] = useState(false)
  /** Pill + panel for each control — only this subtree is “inside” the open popover. */
  const popoverAnchorRefs = useRef<Record<PopoverId, HTMLDivElement | null>>({
    project: null,
    model: null,
    aspect: null,
    style: null,
    refs: null,
    character: null,
  })
  const closePopover = useCallback(() => setOpenPopover(null), [])

  const fid = useId()
  const idCharName = `${fid}-char-name`
  const idTraits = `${fid}-traits`
  const idCustomGenStyle = `${fid}-custom-gen-style`
  const idStyleGroup = `${fid}-style`

  useClosePopoverOnOutsidePointer(openPopover, popoverAnchorRefs, closePopover)

  useLayoutEffect(() => {
    const el = enhanceDialogRef.current
    if (!el) return
    if (enhanceDraft !== null) {
      if (!el.open) el.showModal()
    } else if (el.open) {
      el.close()
    }
  }, [enhanceDraft])

  const syncPromptTextareaHeight = useCallback(() => {
    const el = promptTextareaRef.current
    if (!el) return
    const maxPx = Math.min(
      PROMPT_TEXTAREA_MAX_PX,
      typeof window !== 'undefined' ? window.innerHeight * 0.35 : PROMPT_TEXTAREA_MAX_PX
    )
    el.style.height = 'auto'
    const natural = el.scrollHeight
    const target = Math.max(natural, PROMPT_TEXTAREA_MIN_PX)
    const capped = Math.min(target, maxPx)
    el.style.height = `${capped}px`
    el.style.overflowY = target > maxPx ? 'auto' : 'hidden'
  }, [])

  useLayoutEffect(() => {
    syncPromptTextareaHeight()
  }, [prompt, syncPromptTextareaHeight])

  useEffect(() => {
    const onResize = () => syncPromptTextareaHeight()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [syncPromptTextareaHeight])

  useEffect(() => {
    return () => {
      for (const r of referencesRef.current) {
        URL.revokeObjectURL(r.previewUrl)
      }
    }
  }, [])

  useEffect(() => {
    setTargetProjectId(projectId)
  }, [projectId])

  useEffect(() => {
    setAspectRatioId((current) => {
      const allowed = listAspectRatiosForModel(modelKey)
      if (allowed.includes(current)) return current
      return allowed[0] ?? DEFAULT_ASPECT_RATIO_ID
    })
  }, [modelKey])

  useEffect(() => {
    if (!openPopover) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const id = openPopover
      setOpenPopover(null)
      queueMicrotask(() => {
        const shell = popoverAnchorRefs.current[id]
        const btn = shell?.querySelector('button')
        if (btn instanceof HTMLButtonElement) btn.focus()
      })
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [openPopover])

  function togglePopover(id: PopoverId) {
    setOpenPopover((p) => (p === id ? null : id))
  }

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
    if (modelKey === 'standard') {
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

  /** After a successful run: fresh prompt for the next image. Model/style prefs stay. */
  function resetFormAfterSuccess() {
    setPrompt('')
    setCharName('')
    setTraits([])
    setTraitDraft('')
    setCustomStylePrompt('')
    setReferences((prev) => {
      for (const r of prev) {
        URL.revokeObjectURL(r.previewUrl)
      }
      return []
    })
  }

  /**
   * Flash + preset + no manual title → one-shot generation (title/tags from the text model).
   * Optional tags are merged into the description.
   */
  function shouldUseSimplePath(): boolean {
    return modelKey === 'flash' && styleTab === 'preset' && !charName.trim()
  }

  const showProjectPicker =
    projectOptions != null && projectOptions.length > 1
  const activeProjectName =
    projectOptions?.find((p) => p.id === targetProjectId)?.name ??
    'Project'

  const modelLabel = MODEL_OPTIONS.find((m) => m.key === modelKey)?.label ?? modelKey
  const aspectOptions = listAspectRatiosForModel(modelKey)
  const styleLabel =
    styleTab === 'custom'
      ? 'Custom style'
      : STYLE_PRESETS.find((s) => s.id === presetStyleKey)?.label ?? 'Style'

  async function handleEnhancePrompt() {
    const raw = prompt.trim()
    if (!raw) {
      toast.error('Add a prompt to enhance')
      return
    }
    setEnhanceLoading(true)
    try {
      const { enhanced } = await enhancePromptAction(targetProjectId, raw)
      setEnhanceDraft(enhanced)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not enhance prompt')
    } finally {
      setEnhanceLoading(false)
    }
  }

  function applyEnhancedPrompt() {
    if (enhanceDraft === null) return
    const next = enhanceDraft.trim()
    if (!next) {
      toast.error('Enhanced prompt is empty')
      return
    }
    setPrompt(next)
    setEnhanceDraft(null)
  }

  async function handleGenerate() {
    setLoading(true)
    setGenerating(true)
    try {
      const refPayloads =
        references.length > 0
          ? await referenceItemsToPayloads(references)
          : undefined

      if (shouldUseSimplePath()) {
        if (!prompt.trim()) {
          toast.error('Describe what you want to generate')
          return
        }
        const traitParts = [...traits, traitDraft.trim()].filter(Boolean)
        const description =
          traitParts.length > 0
            ? `${prompt.trim()}\n\nTags or extra direction: ${traitParts.join(', ')}.`
            : prompt.trim()
        await generateSimpleAction(
          targetProjectId,
          description,
          refPayloads,
          'preset',
          presetStyleKey,
          undefined,
          aspectRatioId
        )
      } else {
        if (!prompt.trim()) {
          toast.error('Enter an image prompt')
          return
        }
        if (styleTab === 'custom' && !customStylePrompt.trim()) {
          toast.error('Enter a custom style prompt')
          return
        }
        if (refPayloads?.length && !modelSupportsReferenceImages(modelKey)) {
          toast.error('Reference images require Flash or Pro')
          return
        }
        const traitParts = [...traits, traitDraft.trim()].filter(Boolean)
        const traitsRaw = traitParts.join(',')
        await generateAdvancedAction(
          targetProjectId,
          prompt.trim(),
          charName.trim(),
          traitsRaw,
          modelKey,
          refPayloads,
          styleTab,
          styleTab === 'preset' ? presetStyleKey : undefined,
          styleTab === 'custom' ? customStylePrompt : undefined,
          aspectRatioId
        )
      }
      resetFormAfterSuccess()
      router.refresh()
      setOpenPopover(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Generation failed')
    } finally {
      setLoading(false)
      setGenerating(false)
    }
  }

  return (
    <section
      id="project-generation-composer"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 scroll-mt-24"
      aria-label="Generate image"
      aria-busy={loading}
    >
      <div className="mx-auto flex w-full max-w-[1600px] gap-6 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-0 sm:px-6">
        {/* Spacer matches projects sidebar width (expanded w-60 vs collapsed w-14) + gap-6 to main column. */}
        <div
          className={`hidden shrink-0 lg:block ${PROJECTS_SIDEBAR_WIDTH_TRANSITION} ${sidebarSpacerClass}`}
          aria-hidden
        />
        <div className="pointer-events-auto flex min-w-0 flex-1 flex-col gap-3">
          <div className="rounded-2xl border border-border bg-card/95 p-2 shadow-[0_-4px_24px_rgba(42,33,24,0.08)] backdrop-blur-sm">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/jpg,image/webp,image/heic,image/heif"
          multiple
          className="hidden"
          onChange={(e) => {
            addReferenceFiles(e.target.files)
            e.target.value = ''
          }}
        />

        <div className="flex items-start gap-2">
          <div className="flex shrink-0 flex-wrap items-center gap-1">
            {references.map((r, i) => (
              <div
                key={r.id}
                className="relative h-9 w-9 shrink-0 overflow-hidden rounded-md border border-border bg-muted"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- local object URL */}
                <img
                  src={r.previewUrl}
                  alt={r.file.name?.trim() ? `Ref ${r.file.name}` : `Reference ${i + 1}`}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeReference(r.id)}
                  className="absolute inset-0 flex items-start justify-end bg-foreground/35 p-0.5 text-[10px] leading-none text-primary-foreground opacity-0 hover:opacity-100"
                  aria-label="Remove reference"
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/90 text-foreground hover:bg-muted"
              aria-label="Add reference images"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
            </button>
          </div>
          <div className="relative min-w-0 flex-1">
            <textarea
              ref={promptTextareaRef}
              id="project-generation-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={1}
              placeholder="Describe an image to generate — scene, character, object, style…"
              className="min-h-10 w-full min-w-0 resize-none overflow-x-hidden rounded-xl border border-border bg-input py-2 pl-3 pr-11 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-ring/40"
            />
            <button
              type="button"
              onClick={() => void handleEnhancePrompt()}
              disabled={enhanceLoading || !prompt.trim()}
              title="Enhance prompt with AI"
              aria-label="Enhance prompt with AI"
              aria-busy={enhanceLoading}
              className="absolute right-1.5 top-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card/90 text-foreground shadow-sm transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
            >
              {enhanceLoading ? (
                <svg
                  className="h-4 w-4 animate-spin"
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
              ) : (
                <Sparkles className="h-4 w-4" strokeWidth={2} aria-hidden />
              )}
            </button>
          </div>
        </div>

        <dialog
          ref={enhanceDialogRef}
          onClose={() => setEnhanceDraft(null)}
          className="fixed left-[50%] top-[50%] z-100 max-h-[min(85vh,40rem)] w-[min(calc(100vw-2rem),36rem)] translate-x-[-50%] translate-y-[-50%] rounded-2xl border border-border bg-card p-4 text-foreground shadow-xl backdrop:bg-black/50"
        >
          <h2 className="font-semibold text-foreground">Enhanced prompt</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Edit if you like, then replace the composer text or cancel to keep your original.
          </p>
          <textarea
            value={enhanceDraft ?? ''}
            onChange={(e) => setEnhanceDraft(e.target.value)}
            rows={10}
            className="mt-3 max-h-[min(50vh,24rem)] w-full resize-y rounded-xl border border-border bg-input px-3 py-2 text-sm leading-relaxed text-foreground focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-ring/40"
            aria-label="Enhanced prompt preview"
          />
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setEnhanceDraft(null)}
              className="rounded-xl border border-border bg-muted/80 px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={applyEnhancedPrompt}
              className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Use this prompt
            </button>
          </div>
        </dialog>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {showProjectPicker && (
            <div
              className="relative max-w-[min(100%,11rem)]"
              ref={(el) => {
                popoverAnchorRefs.current.project = el
              }}
            >
              <PillButton
                active={openPopover === 'project'}
                aria-expanded={openPopover === 'project'}
                aria-haspopup={true}
                onClick={() => togglePopover('project')}
              >
                <span className="truncate">{activeProjectName}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
              </PillButton>
              {openPopover === 'project' && (
                <div
                  role="dialog"
                  aria-label="Save to project"
                  className="absolute bottom-full left-0 z-[60] mb-2 max-h-[min(50vh,18rem)] w-[min(calc(100vw-2rem),18rem)] overflow-y-auto rounded-xl border border-border bg-card p-2 shadow-lg"
                >
                  <p className="mb-1.5 px-2 text-xs font-medium text-muted-foreground">
                    Save to project
                  </p>
                  <div className="space-y-0.5">
                    {projectOptions!.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setTargetProjectId(p.id)
                          setOpenPopover(null)
                        }}
                        className={`flex w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                          targetProjectId === p.id
                            ? 'border-primary bg-primary/10 text-foreground'
                            : 'border-transparent text-foreground hover:bg-muted'
                        }`}
                      >
                        <span className="line-clamp-2 font-medium">{p.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div
            className="relative"
            ref={(el) => {
              popoverAnchorRefs.current.model = el
            }}
          >
            <PillButton
              active={openPopover === 'model'}
              aria-expanded={openPopover === 'model'}
              aria-haspopup={true}
              onClick={() => togglePopover('model')}
            >
              <span className="truncate">{modelLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
            </PillButton>
            {openPopover === 'model' && (
              <div
                role="dialog"
                aria-label="Model"
                className="absolute bottom-full left-0 z-[60] mb-2 w-[min(calc(100vw-2rem),17rem)] rounded-xl border border-border bg-card p-2 shadow-lg"
              >
                <div className="space-y-1">
                  {MODEL_OPTIONS.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      disabled={
                        references.length > 0 && !modelSupportsReferenceImages(m.key)
                      }
                      onClick={() => {
                        setModelKey(m.key)
                        setOpenPopover(null)
                      }}
                      className={`flex w-full flex-col rounded-lg border px-3 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        modelKey === m.key
                          ? 'border-primary bg-primary/10 text-foreground'
                          : 'border-transparent text-foreground hover:bg-muted'
                      }`}
                    >
                      <span className="font-medium">{m.label}</span>
                      <span className="text-xs text-muted-foreground">{m.description}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div
            className="relative"
            ref={(el) => {
              popoverAnchorRefs.current.aspect = el
            }}
          >
            <PillButton
              active={openPopover === 'aspect'}
              aria-expanded={openPopover === 'aspect'}
              aria-haspopup={true}
              onClick={() => togglePopover('aspect')}
            >
              <span className="truncate">{aspectRatioId}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
            </PillButton>
            {openPopover === 'aspect' && (
              <div
                role="dialog"
                aria-label="Output aspect ratio"
                className="absolute bottom-full left-0 z-[60] mb-2 max-h-[min(50vh,18rem)] w-[min(calc(100vw-2rem),14rem)] overflow-y-auto rounded-xl border border-border bg-card p-2 shadow-lg"
              >
                <p className="mb-1.5 px-2 text-xs font-medium text-muted-foreground">
                  Output aspect ratio
                </p>
                <div className="space-y-0.5">
                  {aspectOptions.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setAspectRatioId(r)
                        setOpenPopover(null)
                      }}
                      className={`flex w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                        aspectRatioId === r
                          ? 'border-primary bg-primary/10 text-foreground'
                          : 'border-transparent text-foreground hover:bg-muted'
                      }`}
                    >
                      <span className="font-medium tabular-nums">{r}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div
            className="relative"
            ref={(el) => {
              popoverAnchorRefs.current.style = el
            }}
          >
            <PillButton
              active={openPopover === 'style'}
              aria-expanded={openPopover === 'style'}
              aria-haspopup={true}
              onClick={() => togglePopover('style')}
            >
              <span className="truncate">{styleLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
            </PillButton>
            {openPopover === 'style' && (
              <div
                role="dialog"
                aria-labelledby={idStyleGroup}
                className="absolute bottom-full left-0 z-[60] mb-2 max-h-[min(70vh,24rem)] w-[min(calc(100vw-2rem),20rem)] overflow-y-auto rounded-xl border border-border bg-card p-3 shadow-lg"
              >
                <p id={idStyleGroup} className="mb-2 text-xs font-medium text-muted-foreground">
                  Style
                </p>
                <div className="mb-3 flex rounded-lg border border-border bg-muted/80 p-0.5">
                  {(['preset', 'custom'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setStyleTab(tab)}
                      className={`flex-1 rounded-md py-1.5 text-xs font-medium capitalize ${
                        styleTab === tab
                          ? 'bg-card text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
                {styleTab === 'preset' ? (
                  <div className="grid grid-cols-2 gap-2">
                    {STYLE_PRESETS.map((s: CharacterStylePreset) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setPresetStyleKey(s.id)
                          setOpenPopover(null)
                        }}
                        className={`overflow-hidden rounded-lg border text-left transition-colors ${
                          presetStyleKey === s.id
                            ? 'border-primary bg-primary/10 ring-1 ring-primary/25'
                            : 'border-border hover:border-muted-foreground/40'
                        }`}
                      >
                        <span className="relative block aspect-4/3 w-full bg-muted">
                          {/* eslint-disable-next-line @next/next/no-img-element -- static previews */}
                          <img
                            src={s.previewSrc}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        </span>
                        <span className="block px-2 py-1.5 text-xs font-medium text-foreground">
                          {s.label}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor={idCustomGenStyle}
                      className="mb-1 block text-xs text-muted-foreground"
                    >
                      Custom style prompt
                    </label>
                    <textarea
                      id={idCustomGenStyle}
                      value={customStylePrompt}
                      onChange={(e) => setCustomStylePrompt(e.target.value)}
                      rows={3}
                      className="w-full rounded-lg border border-border bg-input px-2 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
                      placeholder="Lighting, medium, palette…"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <div
            className="relative"
            ref={(el) => {
              popoverAnchorRefs.current.refs = el
            }}
          >
            <PillButton
              active={openPopover === 'refs'}
              aria-expanded={openPopover === 'refs'}
              aria-haspopup={true}
              onClick={() => togglePopover('refs')}
            >
              Refs{references.length > 0 ? ` ${references.length}` : ''}
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
            </PillButton>
            {openPopover === 'refs' && (
              <div
                role="dialog"
                aria-label="Reference images"
                className="absolute bottom-full left-0 z-[60] mb-2 w-[min(calc(100vw-2rem),18rem)] rounded-xl border border-border bg-card p-3 shadow-lg"
              >
                <p className="mb-2 text-xs text-muted-foreground">
                  Up to 3 · max 2 MB each · Flash or Pro only
                </p>
                <div className="flex flex-wrap gap-2">
                  {references.map((r) => (
                    <div
                      key={r.id}
                      className="relative h-14 w-14 overflow-hidden rounded-lg border border-border bg-muted"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={r.previewUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeReference(r.id)}
                        className="absolute right-0 top-0 rounded bg-foreground/75 px-1 text-xs text-primary-foreground"
                        aria-label="Remove"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {references.length < MAX_REFERENCE_IMAGES && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex h-14 w-14 items-center justify-center rounded-lg border border-dashed border-border text-muted-foreground hover:border-muted-foreground/50 hover:text-foreground"
                    >
                      <Plus className="h-5 w-5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <div
            className="relative"
            ref={(el) => {
              popoverAnchorRefs.current.character = el
            }}
          >
            <PillButton
              active={openPopover === 'character'}
              aria-expanded={openPopover === 'character'}
              aria-haspopup={true}
              onClick={() => togglePopover('character')}
            >
              <span className="truncate">
                {charName.trim() ? charName.trim() : 'Title & tags'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
            </PillButton>
            {openPopover === 'character' && (
              <div
                role="dialog"
                aria-label="Title and tags"
                className="absolute bottom-full left-0 z-[60] mb-2 w-[min(calc(100vw-2rem),19rem)] rounded-xl border border-border bg-card p-3 shadow-lg"
              >
                <p className="mb-2 text-xs text-muted-foreground">
                  Optional for Flash + a preset (we infer a title). Required when
                  using Pro, Standard, or custom style so advanced generation has a
                  clear label.
                </p>
                <label
                  htmlFor={idCharName}
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  Title
                </label>
                <input
                  id={idCharName}
                  value={charName}
                  onChange={(e) => setCharName(e.target.value)}
                  className="mb-3 w-full rounded-lg border border-border bg-input px-2 py-1.5 text-sm text-foreground"
                  placeholder="e.g. Midnight market"
                />
                <label
                  htmlFor={idTraits}
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  Tags
                </label>
                <div className="flex min-h-[2.5rem] flex-wrap items-center gap-1 rounded-lg border border-border bg-input px-2 py-1">
                  {traits.map((t, i) => (
                    <span
                      key={`${i}-${t}`}
                      className="inline-flex items-center gap-0.5 rounded-full border border-border bg-muted/80 px-2 py-0.5 text-xs text-foreground"
                    >
                      <span className="max-w-[140px] truncate">{t}</span>
                      <button
                        type="button"
                        onClick={() => setTraits((prev) => prev.filter((_, j) => j !== i))}
                        className="text-muted-foreground hover:text-foreground"
                        aria-label={`Remove ${t}`}
                      >
                        ×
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
                      }
                      if (e.key === 'Backspace' && !traitDraft && traits.length > 0) {
                        e.preventDefault()
                        setTraits((prev) => prev.slice(0, -1))
                      }
                    }}
                    className="min-w-[6ch] flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                    placeholder={traits.length ? 'Add…' : 'Tag, Enter'}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              aria-busy={loading}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <svg
                    className="h-4 w-4 animate-spin"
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
                  …
                </>
              ) : (
                <>
                  Generate
                </>
              )}
            </button>
          </div>
        </div>
          </div>
        </div>
      </div>
    </section>
  )
}
