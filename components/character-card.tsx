'use client'

import Link from 'next/link'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'

type Props = {
  id: string
  projectId: string
  name: string
  traits: string[]
  imageUrl: string
  createdAt: Date
  /** Derived from another character in this project */
  isVariant?: boolean
  /** When set (e.g. gallery trait filter), matching pills are emphasized and listed first so they stay visible before +n */
  activeTraitFilters?: string[]
}

const PILL_BASE =
  'max-w-full shrink-0 border px-2 py-0.5 rounded-full text-xs transition-colors duration-150'

function pillClassName(highlighted: boolean): string {
  return highlighted
    ? `${PILL_BASE} border-primary/50 bg-primary/12 font-medium text-foreground ring-1 ring-primary/20`
    : `${PILL_BASE} border-border/60 bg-background/80 text-muted-foreground`
}

const PLUS_CLASS = 'shrink-0 px-2 py-0.5 text-muted-foreground text-xs'

/** Max k traits to show on one row; remainder as +m. k === traits.length means no + chip. */
function maxTraitsThatFitRow(
  rowWidth: number,
  pillWidths: readonly number[],
  plusWidthForHidden: (hidden: number) => number,
  gapPx: number,
): number {
  const n = pillWidths.length
  if (n === 0) return 0
  if (rowWidth <= 0 || !Number.isFinite(rowWidth)) return n

  const row = (k: number): number => {
    let total = 0
    for (let i = 0; i < k; i++) {
      total += pillWidths[i]!
      if (i < k - 1) total += gapPx
    }
    if (k < n) {
      total += gapPx + plusWidthForHidden(n - k)
    }
    return total
  }

  for (let k = n; k >= 0; k--) {
    if (k === 0) {
      if (plusWidthForHidden(n) <= rowWidth) return 0
      continue
    }
    if (row(k) <= rowWidth) return k
  }
  return 0
}

export function CharacterCard({
  id,
  projectId,
  name,
  traits,
  imageUrl,
  createdAt,
  isVariant = false,
  activeTraitFilters,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)
  const [visibleCount, setVisibleCount] = useState(traits.length)
  const highlightSet = useMemo(
    () => new Set(activeTraitFilters ?? []),
    [activeTraitFilters],
  )

  const orderedTraits = useMemo(() => {
    if (!activeTraitFilters?.length) return traits
    const set = new Set(activeTraitFilters)
    const matches: string[] = []
    const rest: string[] = []
    for (const t of traits) {
      if (set.has(t)) matches.push(t)
      else rest.push(t)
    }
    return [...matches, ...rest]
  }, [traits, activeTraitFilters])

  const orderedKey = useMemo(() => orderedTraits.join('\0'), [orderedTraits])

  useLayoutEffect(() => {
    const el = containerRef.current
    if (!el) return

    let raf = 0
    const runMeasure = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const container = containerRef.current
        const measure = measureRef.current
        if (!container || !measure || orderedTraits.length === 0) {
          setVisibleCount(orderedTraits.length)
          return
        }

        const rowWidth = container.clientWidth
        const style = getComputedStyle(container)
        const gapRaw = style.columnGap || style.gap
        const gapPx = Number.parseFloat(gapRaw) || 6

        const pillEls = measure.querySelectorAll<HTMLElement>('[data-trait-chip]')
        const pillWidths = [...pillEls].map((e) => e.getBoundingClientRect().width)

        const plusEls = measure.querySelectorAll<HTMLElement>('[data-plus-count]')
        const plusByHidden = new Map<number, number>()
        plusEls.forEach((e) => {
          const h = Number(e.dataset.plusCount)
          if (Number.isFinite(h)) {
            plusByHidden.set(h, e.getBoundingClientRect().width)
          }
        })
        const plusWidthForHidden = (hidden: number) =>
          plusByHidden.get(hidden) ?? 0

        const k = maxTraitsThatFitRow(
          rowWidth,
          pillWidths,
          plusWidthForHidden,
          gapPx,
        )
        setVisibleCount(k)
      })
    }

    runMeasure()
    const ro = new ResizeObserver(runMeasure)
    ro.observe(el)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [orderedKey, orderedTraits.length])

  const hidden = orderedTraits.length - visibleCount
  const visibleTraits = orderedTraits.slice(0, visibleCount)

  return (
    <div
      id={`character-card-${id}`}
      className="scroll-mt-[max(5rem,env(safe-area-inset-top))]"
    >
      <Link
        href={`/dashboard/${projectId}/characters/${id}`}
        className="group block bg-card border border-border rounded-xl overflow-hidden hover:border-muted-foreground/30 transition-colors"
      >
        <div className="relative aspect-square overflow-hidden bg-muted">
          {isVariant && (
            <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-md bg-black/60 text-[10px] font-medium text-amber-200/95 border border-amber-700/50">
              Variant
            </span>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>
        <div className="p-3">
          <h3 className="font-semibold text-foreground text-sm mb-2">{name}</h3>
          <div className="relative mb-2">
            {/* Off-screen mirror for widths: same typography as visible row */}
            <div
              ref={measureRef}
              aria-hidden
              className="pointer-events-none absolute -left-[10000px] top-0 z-0 flex flex-nowrap items-center gap-x-1.5"
            >
              {orderedTraits.map((t, i) => (
                <span
                  key={`m-${id}-${i}`}
                  data-trait-chip
                  className={pillClassName(highlightSet.has(t))}
                >
                  {t}
                </span>
              ))}
              {orderedTraits.length > 0 &&
                Array.from({ length: orderedTraits.length }, (_, i) => i + 1).map((m) => (
                  <span
                    key={`p-${id}-${m}`}
                    data-plus-count={m}
                    className={PLUS_CLASS}
                  >
                    +{m}
                  </span>
                ))}
            </div>
            <div
              ref={containerRef}
              className="flex min-h-[1.5rem] flex-nowrap items-center gap-x-1.5 gap-y-1 overflow-hidden"
            >
              {visibleTraits.map((t, i) => (
                <span
                  key={`${id}-trait-${i}-${t}`}
                  className={pillClassName(highlightSet.has(t))}
                >
                  {t}
                </span>
              ))}
              {hidden > 0 && (
                <span className={PLUS_CLASS}>+{hidden}</span>
              )}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {new Date(createdAt).toLocaleDateString()}
          </p>
        </div>
      </Link>
    </div>
  )
}
