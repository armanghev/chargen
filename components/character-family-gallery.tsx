'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CharacterActions } from '@/components/character-actions'
import { CharacterVariantForm } from '@/components/character-variant-form'

export type CharacterFamilyMember = {
  id: string
  name: string
  traits: string[]
  promptUsed: string
  modelUsed: string
  imageUrl: string
  createdAt: string
  parentCharacterId: string | null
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
  const router = useRouter()
  const galleryRef = useRef<HTMLDivElement>(null)
  const wheelAccum = useRef(0)
  const touchStartX = useRef<number | null>(null)
  const [index, setIndex] = useState(() => {
    const i = members.findIndex((m) => m.id === initialSelectedId)
    return i >= 0 ? i : 0
  })

  useEffect(() => {
    const i = members.findIndex((m) => m.id === initialSelectedId)
    if (i >= 0) setIndex(i)
  }, [initialSelectedId, members])

  useEffect(() => {
    const id = members[index]?.id
    if (!id || id === initialSelectedId) return
    router.replace(`/projects/${projectId}/characters/${id}`, { scroll: false })
  }, [index, members, projectId, router, initialSelectedId])

  const selected = members[index] ?? members[0]
  const total = members.length
  const hasNav = total > 1

  const parent = useMemo(() => {
    if (!selected?.parentCharacterId) return null
    return members.find((m) => m.id === selected.parentCharacterId) ?? null
  }, [members, selected])

  const goPrev = useCallback(() => {
    setIndex((i) => (i - 1 + total) % total)
  }, [total])

  const goNext = useCallback(() => {
    setIndex((i) => (i + 1) % total)
  }, [total])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!hasNav) return
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        goPrev()
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        goNext()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hasNav, goPrev, goNext])

  const WHEEL_THRESHOLD = 72

  useEffect(() => {
    const el = galleryRef.current
    if (!el || !hasNav) return

    function onWheel(e: WheelEvent) {
      const raw =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      if (raw === 0) return
      e.preventDefault()
      const prev = wheelAccum.current
      let next = prev + raw
      if (prev !== 0 && Math.sign(prev) !== 0 && Math.sign(raw) !== 0) {
        if (Math.sign(prev) !== Math.sign(raw)) next = raw
      }
      wheelAccum.current = next
      while (wheelAccum.current >= WHEEL_THRESHOLD) {
        wheelAccum.current -= WHEEL_THRESHOLD
        goNext()
      }
      while (wheelAccum.current <= -WHEEL_THRESHOLD) {
        wheelAccum.current += WHEEL_THRESHOLD
        goPrev()
      }
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [hasNav, goPrev, goNext])

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null
  }, [])

  const onTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      if (!hasNav || touchStartX.current == null) return
      const x = e.changedTouches[0]?.clientX
      if (x == null) return
      const dx = x - touchStartX.current
      touchStartX.current = null
      if (Math.abs(dx) < 48) return
      if (dx > 0) goPrev()
      else goNext()
    },
    [hasNav, goPrev, goNext]
  )

  if (!selected) {
    return null
  }

  const traits = selected.traits

  return (
    <div>
      <div className="flex items-center gap-2 text-sm text-neutral-500 mb-6">
        <Link href="/projects" className="hover:text-white transition-colors">
          Projects
        </Link>
        <span>/</span>
        <Link
          href={`/projects/${projectId}`}
          className="hover:text-white transition-colors"
        >
          {projectName}
        </Link>
        <span>/</span>
        <span className="text-neutral-300 truncate max-w-[min(100%,12rem)] sm:max-w-none">
          {selected.name}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
        <div
          ref={galleryRef}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          className="relative aspect-square rounded-2xl overflow-hidden bg-neutral-800"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={selected.id}
            src={selected.imageUrl}
            alt={selected.name}
            className="w-full h-full object-cover pointer-events-none select-none"
          />

          {hasNav && (
            <>
              <button
                type="button"
                onClick={goPrev}
                className="absolute left-2 top-1/2 -translate-y-1/2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white border border-white/15 hover:bg-black/75 transition-colors shadow-lg"
                aria-label="Previous portrait (loops)"
              >
                <span className="text-lg leading-none" aria-hidden>
                  ‹
                </span>
              </button>
              <button
                type="button"
                onClick={goNext}
                className="absolute right-2 top-1/2 -translate-y-1/2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white border border-white/15 hover:bg-black/75 transition-colors shadow-lg"
                aria-label="Next portrait (loops)"
              >
                <span className="text-lg leading-none" aria-hidden>
                  ›
                </span>
              </button>
              <div
                className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-black/55 text-xs text-neutral-200 border border-white/10 tabular-nums"
                title="Scroll or swipe to move; wraps from last to first"
              >
                {index + 1} / {total}
              </div>
            </>
          )}
        </div>

        <div className="space-y-6 min-w-0">
          <div>
            <h1 className="text-3xl font-bold text-white">{selected.name}</h1>
            {parent && (
              <p className="text-sm text-amber-200/90 mt-2">
                Variant of{' '}
                <Link
                  href={`/projects/${projectId}/characters/${parent.id}`}
                  className="underline hover:text-amber-100"
                >
                  {parent.name}
                </Link>
              </p>
            )}
            <div className="flex flex-wrap gap-2 mt-3">
              {traits.map((t) => (
                <span
                  key={t}
                  className="px-3 py-1 bg-indigo-900/40 border border-indigo-700 text-indigo-300 rounded-full text-sm"
                >
                  {t}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-neutral-500 uppercase tracking-wide">
              Prompt used
            </p>
            <p className="text-sm text-neutral-400 bg-neutral-900 rounded-lg p-3 wrap-break-word">
              {selected.promptUsed}
            </p>
          </div>

          <div className="flex gap-6 text-sm text-neutral-500 flex-wrap">
            <div>
              <span className="text-neutral-600 text-xs uppercase tracking-wide block">
                Model
              </span>
              <span className="text-neutral-300">{selected.modelUsed}</span>
            </div>
            <div>
              <span className="text-neutral-600 text-xs uppercase tracking-wide block">
                Created
              </span>
              <span className="text-neutral-300">
                {new Date(selected.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>

          <CharacterActions
            key={selected.id}
            charId={selected.id}
            projectId={projectId}
            imageUrl={selected.imageUrl}
            charName={selected.name}
            removeBgEnabled={removeBgEnabled}
          />

          <div className="border border-neutral-800 rounded-xl p-6 bg-neutral-900/50">
            <h2 className="text-lg font-semibold text-white mb-1">Create a variant</h2>
            <p className="text-sm text-neutral-500 mb-4">
              Variants are based on the portrait shown on the left. Switch images to pick a
              different starting portrait, then describe your edit below.
            </p>
            <CharacterVariantForm charId={selected.id} projectId={projectId} />
          </div>
        </div>
      </div>
    </div>
  )
}
