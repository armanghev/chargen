'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import Link from 'next/link'
import { CharacterActions } from '@/components/character-actions'
import { CharacterVariantForm } from '@/components/character-variant-form'
import { formatModelUsedForDisplay } from '@/lib/gemini'
import { parseStyleKey } from '@/lib/character-styles'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const SLIDE_MS = 320
const SLIDE_EASE = 'cubic-bezier(0.25, 1, 0.5, 1)'

function isEditableTarget(el: EventTarget | null): boolean {
  if (!el || !(el instanceof Element)) return false
  const node = el as HTMLElement
  if (node.isContentEditable) return true
  const tag = node.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return node.closest('[contenteditable="true"]') != null
}

function slideDirection(from: number, to: number, total: number): 1 | -1 {
  const forward = (from + 1) % total === to
  if (forward) return 1
  const backward = (from - 1 + total) % total === to
  if (backward) return -1
  const diff = (to - from + total) % total
  return diff <= total / 2 ? 1 : -1
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    (onStoreChange) => {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
      mq.addEventListener('change', onStoreChange)
      return () => mq.removeEventListener('change', onStoreChange)
    },
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => false
  )
}

export type CharacterFamilyMember = {
  id: string
  name: string
  traits: string[]
  promptUsed: string
  modelUsed: string
  imageUrl: string
  createdAt: string
  parentCharacterId: string | null
  styleKey: string | null
}

type Props = {
  projectId: string
  projectName: string
  members: CharacterFamilyMember[]
  initialSelectedId: string
  removeBgEnabled: boolean
}

export function CharacterFamilyGallery({
  projectId,
  projectName,
  members,
  initialSelectedId,
  removeBgEnabled,
}: Props) {
  const galleryRef = useRef<HTMLDivElement>(null)
  const layoutRef = useRef<HTMLDivElement>(null)
  const rightColumnRef = useRef<HTMLDivElement>(null)
  const pointerStartX = useRef<number | null>(null)
  const animating = useRef(false)
  const prefersReducedMotion = usePrefersReducedMotion()
  const [index, setIndex] = useState(() => {
    const i = members.findIndex((m) => m.id === initialSelectedId)
    return i >= 0 ? i : 0
  })
  type SlideState = { from: number; to: number; dir: 1 | -1 }
  const [slide, setSlide] = useState<SlideState | null>(null)
  const [slideEntered, setSlideEntered] = useState(false)

  const membersKey = useMemo(() => members.map((m) => m.id).join(','), [members])
  const [mainPortraitLoaded, setMainPortraitLoaded] = useState(false)
  const familyPrefetchKeyRef = useRef<string | null>(null)

  useEffect(() => {
    setMainPortraitLoaded(false)
    familyPrefetchKeyRef.current = null
  }, [membersKey])

  const onMainPortraitLoad = useCallback(() => {
    setMainPortraitLoaded(true)
  }, [])

  // Only react to route identity (initial portrait), not when `members` gets a new array
  // reference from the server — otherwise we snap selection back to the URL’s character
  // after refresh while the user had swiped to another family member, and Delete would
  // target the wrong row (often the root → cascade-deletes every variant).
  useEffect(() => {
    const i = members.findIndex((m) => m.id === initialSelectedId)
    if (i < 0) return
    setIndex((prev) => {
      if (prev === i) return prev
      setSlide(null)
      animating.current = false
      return i
    })
    // members: read for findIndex only when initialSelectedId changes (new route)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally omit members
  }, [initialSelectedId])

  // Keep the URL in sync for sharing/bookmarks without router.replace — that would
  // soft-navigate and refetch RSC payloads for each /characters/[id] route even though
  // this page already loaded the full family on the first request.
  useEffect(() => {
    const id = members[index]?.id
    if (!id) return
    const path = `/dashboard/${projectId}/characters/${id}`
    if (typeof window === 'undefined') return
    if (window.location.pathname === path) return
    window.history.replaceState(window.history.state, '', path)
  }, [index, members, projectId])

  const selected = members[index] ?? members[0]
  const total = members.length
  const hasNav = total > 1
  const portraitTransitioning = Boolean(slide && !prefersReducedMotion)

  useEffect(() => {
    if (!mainPortraitLoaded || total <= 1) return
    const key = [...members]
      .map((m) => m.id)
      .sort()
      .join(',')
    if (familyPrefetchKeyRef.current === key) return
    familyPrefetchKeyRef.current = key
    for (const m of members) {
      const img = new Image()
      img.src = m.imageUrl
    }
  }, [mainPortraitLoaded, members, total])

  const parent = useMemo(() => {
    if (!selected?.parentCharacterId) return null
    return members.find((m) => m.id === selected.parentCharacterId) ?? null
  }, [members, selected])

  const goPrev = useCallback(() => {
    if (!hasNav || animating.current) return
    if (prefersReducedMotion) {
      setIndex((i) => (i - 1 + total) % total)
      return
    }
    animating.current = true
    setIndex((i) => {
      const next = (i - 1 + total) % total
      setSlide({ from: i, to: next, dir: slideDirection(i, next, total) })
      // Keep index on `from` until the transition ends so actions match the visible portrait.
      return i
    })
  }, [hasNav, total, prefersReducedMotion])

  const goNext = useCallback(() => {
    if (!hasNav || animating.current) return
    if (prefersReducedMotion) {
      setIndex((i) => (i + 1) % total)
      return
    }
    animating.current = true
    setIndex((i) => {
      const next = (i + 1) % total
      setSlide({ from: i, to: next, dir: slideDirection(i, next, total) })
      return i
    })
  }, [hasNav, total, prefersReducedMotion])

  /** In-family navigation without Next.js routing (avoids RSC fetches). Returns true if handled client-side. */
  const navigateToFamilyMember = useCallback(
    (targetId: string) => {
      const targetIdx = members.findIndex((m) => m.id === targetId)
      if (targetIdx < 0) return false
      if (animating.current) return false
      setIndex((currentIdx) => {
        if (targetIdx === currentIdx) return currentIdx
        if (prefersReducedMotion) {
          return targetIdx
        }
        animating.current = true
        setSlide({
          from: currentIdx,
          to: targetIdx,
          dir: slideDirection(currentIdx, targetIdx, total),
        })
        return currentIdx
      })
      return true
    },
    [members, total, prefersReducedMotion]
  )

  useEffect(() => {
    if (!slide || prefersReducedMotion) {
      setSlideEntered(false)
      return
    }
    setSlideEntered(false)
    let raf1 = 0
    let raf2 = 0
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setSlideEntered(true))
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [slide, prefersReducedMotion])

  const onSlideTransitionEnd = useCallback(() => {
    if (!slide) return
    animating.current = false
    setIndex(slide.to)
    setSlide(null)
    setSlideEntered(false)
  }, [slide])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!hasNav) return
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      if (isEditableTarget(document.activeElement)) return
      e.preventDefault()
      if (e.key === 'ArrowLeft') goPrev()
      else goNext()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hasNav, goPrev, goNext])

  // On lg, forward wheel deltas to the right column when the pointer is over the layout
  // (e.g. portrait) but not the scrollable column — so the pane scrolls without hovering
  // the scrollbar. Scoped to the two-column container (not document) so other scroll
  // surfaces (page chrome, nested modals, breadcrumbs) keep native behavior. At column
  // scroll bounds, allow default so the page can still scroll.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const layout = layoutRef.current
    if (!layout) return

    const onWheel = (e: WheelEvent) => {
      if (!mq.matches) return
      const el = rightColumnRef.current
      if (!el) return
      if (el.contains(e.target as Node)) return
      if (el.scrollHeight <= el.clientHeight + 1) return
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight)
      const dy = e.deltaY
      const atTop = el.scrollTop <= 0
      const atBottom = el.scrollTop >= maxScroll - 1
      if (dy < 0 && atTop) return
      if (dy > 0 && atBottom) return
      e.preventDefault()
      el.scrollTop = Math.min(maxScroll, Math.max(0, el.scrollTop + dy))
    }
    const wheelOpts: AddEventListenerOptions = { capture: true, passive: false }
    layout.addEventListener('wheel', onWheel, wheelOpts)
    return () => layout.removeEventListener('wheel', onWheel, wheelOpts)
    // Re-run when the two-column layout mounts (e.g. members arrive after first paint).
  }, [membersKey])

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!hasNav || e.button !== 0) return
      if ((e.target as HTMLElement).closest('button')) return
      pointerStartX.current = e.clientX
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    [hasNav]
  )

  const onPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (pointerStartX.current == null) return
      const dx = e.clientX - pointerStartX.current
      pointerStartX.current = null
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {
        /* already released */
      }
      if (Math.abs(dx) < 48) return
      if (dx > 0) goPrev()
      else goNext()
    },
    [goPrev, goNext]
  )

  const onPointerCancel = useCallback(() => {
    pointerStartX.current = null
  }, [])

  const transitionStyle = useMemo(
    () =>
      prefersReducedMotion
        ? undefined
        : ({ transition: `transform ${SLIDE_MS}ms ${SLIDE_EASE}` } as const),
    [prefersReducedMotion]
  )

  if (!selected) {
    return null
  }

  const traits = selected.traits

  const outgoingTransform =
    slide && !prefersReducedMotion
      ? slideEntered
        ? slide.dir === 1
          ? 'translateX(-100%)'
          : 'translateX(100%)'
        : 'translateX(0)'
      : undefined

  const incomingTransform =
    slide && !prefersReducedMotion
      ? slideEntered
        ? 'translateX(0)'
        : slide.dir === 1
          ? 'translateX(100%)'
          : 'translateX(-100%)'
      : undefined

  return (
    <div>
      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
        <Link href="/dashboard" className="hover:text-foreground transition-colors">
          Projects
        </Link>
        <span>/</span>
        <Link
          href={`/dashboard/${projectId}`}
          className="hover:text-foreground transition-colors"
        >
          {projectName}
        </Link>
        <span>/</span>
        <span className="text-foreground/90 truncate max-w-[min(100%,12rem)] sm:max-w-none">
          {selected.name}
        </span>
      </div>

      <div
        ref={layoutRef}
        className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start lg:items-stretch lg:min-h-0 lg:h-[calc(100dvh-11rem)]"
      >
        {/* Outer: lg:h-full so % height resolves. Inner: aspect-square needs a definite axis — w-auto+h-auto collapses (only absolute kids). Mobile: w-full; lg: h-full + w-auto so side = min(column w,h). */}
        <div className="flex min-h-0 min-w-0 w-full items-center justify-center lg:h-full lg:min-h-0">
          <div
            ref={galleryRef}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
            className="relative aspect-square w-full max-w-full min-h-0 min-w-0 shrink-0 overflow-hidden rounded-2xl bg-transparent touch-pan-y border-2 border-border lg:h-full lg:w-auto lg:max-w-full"
          >
            {slide && !prefersReducedMotion ? (
              <>
                <div
                  className="absolute inset-0 z-0 flex items-center justify-center"
                  style={{
                    transform: outgoingTransform,
                    ...transitionStyle,
                  }}
                  onTransitionEnd={(e) => {
                    if (e.propertyName !== 'transform') return
                    onSlideTransitionEnd()
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={members[slide.from]!.imageUrl}
                    alt={members[slide.from]!.name}
                    onLoad={onMainPortraitLoad}
                    className="max-h-full max-w-full h-auto w-auto object-contain pointer-events-none select-none"
                  />
                </div>
                <div
                  className="absolute inset-0 z-1 flex items-center justify-center"
                  style={{
                    transform: incomingTransform,
                    ...transitionStyle,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={members[slide.to]!.imageUrl}
                    alt={members[slide.to]!.name}
                    onLoad={onMainPortraitLoad}
                    className="max-h-full max-w-full h-auto w-auto object-contain pointer-events-none select-none"
                  />
                </div>
              </>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  key={selected.id}
                  src={selected.imageUrl}
                  alt={selected.name}
                  onLoad={onMainPortraitLoad}
                  fetchPriority="high"
                  className="max-h-full max-w-full h-auto w-auto object-contain pointer-events-none select-none"
                />
              </div>
            )}

            {hasNav && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={!!slide}
                  className="absolute left-2 top-1/2 -translate-y-1/2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white border border-white/15 hover:bg-black/75 transition-colors shadow-lg disabled:opacity-40 disabled:pointer-events-none"
                  aria-label="Previous portrait (loops)"
                >
                  <span className="text-lg leading-none" aria-hidden>
                    <ChevronLeft className="w-4 h-4" />
                  </span>
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  disabled={!!slide}
                  className="absolute right-2 top-1/2 -translate-y-1/2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white border border-white/15 hover:bg-black/75 transition-colors shadow-lg disabled:opacity-40 disabled:pointer-events-none"
                  aria-label="Next portrait (loops)"
                >
                  <span className="text-lg leading-none" aria-hidden>
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </button>
                <div
                  className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-black/55 text-xs text-neutral-200 border border-white/10 tabular-nums pointer-events-none"
                  title="Drag horizontally or use buttons; wraps from last to first"
                >
                  {index + 1} / {total}
                </div>
              </>
            )}
          </div>
        </div>

        <div
          ref={rightColumnRef}
          className="space-y-6 min-w-0 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:[scrollbar-width:none] lg:[-ms-overflow-style:none] lg:[&::-webkit-scrollbar]:hidden"
        >
          <div>
            <div className="flex items-end gap-2">
            <h1 className="text-3xl font-bold text-foreground">{selected.name}</h1>
            {parent && (
              <p className="text-sm text-muted-foreground mt-2">
                Variant of{' '}
                <a
                  href={`/dashboard/${projectId}/characters/${parent.id}`}
                  className="font-medium text-link underline decoration-link/40 underline-offset-2 hover:text-link-hover hover:decoration-link-hover/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-sm"
                  onClick={(e) => {
                    if (
                      e.metaKey ||
                      e.ctrlKey ||
                      e.shiftKey ||
                      e.altKey ||
                      e.button !== 0
                    ) {
                      return
                    }
                    if (navigateToFamilyMember(parent.id)) e.preventDefault()
                  }}
                >
                  {parent.name}
                </a>
              </p>
            )}
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              {traits.map((t) => (
                <span
                  key={t}
                  className="px-3 py-1 bg-primary/10 border border-primary/35 text-foreground rounded-full text-sm"
                >
                  {t}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">
              Prompt used
            </p>
            <p className="text-sm text-foreground/90 bg-card border border-border rounded-lg p-3 wrap-break-word">
              {selected.promptUsed}
            </p>
          </div>

          <div className="flex gap-6 text-sm text-muted-foreground flex-wrap">
            <div>
              <span className="text-muted-foreground/90 text-xs uppercase tracking-wide block">
                Model
              </span>
              <span className="text-foreground/90">
                {formatModelUsedForDisplay(selected.modelUsed)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground/90 text-xs uppercase tracking-wide block">
                Created
              </span>
              <span className="text-foreground/90">
                {new Date(selected.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>

          <CharacterActions
            key={selected.id}
            charId={selected.id}
            projectId={projectId}
            charName={selected.name}
            removeBgEnabled={removeBgEnabled}
            isVariant={selected.parentCharacterId != null}
            afterDeleteHref={
              parent
                ? `/dashboard/${projectId}/characters/${parent.id}`
                : undefined
            }
            deleteDisabled={portraitTransitioning}
          />

          <div className="border border-border rounded-xl p-6 bg-card/80 mb-0.5">
            <h2 className="text-lg font-semibold text-foreground mb-1">Create a variant</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Variants use the portrait on the left as reference. Switch images to change the
              starting point. Use Same, Preset, or Custom output style; the variant prompt is
              required only in Same mode.
            </p>
            <CharacterVariantForm
              charId={selected.id}
              projectId={projectId}
              defaultStyleKey={parseStyleKey(selected.styleKey)}
              disabled={portraitTransitioning}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
