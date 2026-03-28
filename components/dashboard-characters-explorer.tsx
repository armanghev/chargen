'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { CharacterCard } from '@/components/character-card'
import { GallerySearchTraitToolbar } from '@/components/gallery-search-trait-toolbar'

export type DashboardExplorerItem = {
  id: string
  projectId: string
  name: string
  traits: string[]
  imageUrl: string
  createdAt: string
  isVariant: boolean
}

type Props = {
  initialItems: DashboardExplorerItem[]
  initialNextCursor: string | null
  pageSize: number
  initialQ: string
  initialTraitFilters: string[]
  traitsForChips: string[]
  /** True when URL has no q / trait params (first meaningful page load) */
  filterIsEmpty: boolean
}

function DashboardCharactersEmpty() {
  return (
    <div className="mx-auto max-w-lg rounded-xl border border-border bg-card/80 px-8 py-14 text-center shadow-sm">
      <h2 className="font-serif text-xl font-semibold text-foreground">
        No characters yet
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Open a project from the sidebar to generate your first character.
        Everything you create appears here across all projects.
      </p>
    </div>
  )
}

export function DashboardCharactersExplorer({
  initialItems,
  initialNextCursor,
  pageSize,
  initialQ,
  initialTraitFilters,
  traitsForChips,
  filterIsEmpty,
}: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const [searchQuery, setSearchQuery] = useState(initialQ)
  const [activeTraits, setActiveTraits] = useState(initialTraitFilters)

  useEffect(() => {
    setSearchQuery(initialQ)
  }, [initialQ])

  useEffect(() => {
    setActiveTraits(initialTraitFilters)
  }, [initialTraitFilters])

  const replaceListQuery = useCallback(
    (q: string, traits: string[]) => {
      const params = new URLSearchParams()
      const trimmed = q.trim()
      if (trimmed) params.set('q', trimmed)
      for (const t of traits) params.append('trait', t)
      const qs = params.toString()
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    },
    [pathname, router]
  )

  const [items, setItems] = useState(initialItems)
  const [nextCursor, setNextCursor] = useState(initialNextCursor)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setItems(initialItems)
    setNextCursor(initialNextCursor)
    setError(null)
  }, [initialItems, initialNextCursor])

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return
    setLoadingMore(true)
    setError(null)
    try {
      const params = new URLSearchParams({
        cursor: nextCursor,
        limit: String(pageSize),
      })
      const tq = searchQuery.trim()
      if (tq) params.set('q', tq)
      for (const t of activeTraits) params.append('trait', t)
      const res = await fetch(`/api/dashboard/characters?${params}`)
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(body.error ?? res.statusText)
      }
      const data = (await res.json()) as {
        items: DashboardExplorerItem[]
        nextCursor: string | null
      }
      setItems((prev) => [...prev, ...data.items])
      setNextCursor(data.nextCursor)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load')
    } finally {
      setLoadingMore(false)
    }
  }, [nextCursor, loadingMore, pageSize, searchQuery, activeTraits])

  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !nextCursor) return
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMore()
        }
      },
      { rootMargin: '280px' }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [loadMore, nextCursor])

  const hasSearch = searchQuery.trim().length > 0

  const clearSearch = useCallback(() => {
    setSearchQuery('')
    const params = new URLSearchParams(searchParams.toString())
    params.delete('q')
    const qs = params.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }, [pathname, router, searchParams])

  if (filterIsEmpty && initialItems.length === 0) {
    return <DashboardCharactersEmpty />
  }

  return (
    <div>
      <GallerySearchTraitToolbar
        idPrefix="dashboard"
        searchQuery={searchQuery}
        onSearchChange={(value) => {
          setSearchQuery(value)
          const params = new URLSearchParams()
          const trimmed = value.trim()
          if (trimmed) params.set('q', trimmed)
          for (const t of activeTraits) params.append('trait', t)
          const qs = params.toString()
          router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
        }}
        onClearSearch={clearSearch}
        traitsForChips={traitsForChips}
        activeTraits={activeTraits}
        onToggleTrait={(trait) => {
          const next = activeTraits.includes(trait)
            ? activeTraits.filter((t) => t !== trait)
            : [...activeTraits, trait]
          setActiveTraits(next)
          replaceListQuery(searchQuery, next)
        }}
        onClearTraits={() => {
          setActiveTraits([])
          replaceListQuery(searchQuery, [])
        }}
      />

      {items.length === 0 ? (
        <div className="py-12 text-center">
          {hasSearch && activeTraits.length === 0 ? (
            <div className="mx-auto max-w-sm space-y-4">
              <p className="text-sm text-muted-foreground">
                No matches for your search. Try a different term or clear the
                search to see more characters.
              </p>
              <button
                type="button"
                onClick={clearSearch}
                className="inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Clear search
              </button>
            </div>
          ) : !hasSearch && activeTraits.length > 0 ? (
            <div className="mx-auto max-w-sm space-y-4">
              <p className="text-sm text-muted-foreground">
                No characters match these traits across your projects. Try
                removing a trait or clear filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveTraits([])
                  replaceListQuery(searchQuery, [])
                }}
                className="inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Clear filters
              </button>
              <p className="text-xs text-muted-foreground">
                Characters must include every selected trait.
              </p>
            </div>
          ) : hasSearch && activeTraits.length > 0 ? (
            <div className="mx-auto max-w-sm space-y-4">
              <p className="text-sm text-muted-foreground">
                No characters match your search and selected traits. Try
                clearing one or both.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={clearSearch}
                  className="inline-flex rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
                >
                  Clear search
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTraits([])
                    replaceListQuery(searchQuery, [])
                  }}
                  className="inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Clear trait filters
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No characters match these filters.
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {items.map((c) => (
            <CharacterCard
              key={c.id}
              id={c.id}
              projectId={c.projectId}
              name={c.name}
              traits={c.traits}
              imageUrl={c.imageUrl}
              createdAt={new Date(c.createdAt)}
              isVariant={c.isVariant}
              activeTraitFilters={
                activeTraits.length > 0 ? activeTraits : undefined
              }
            />
          ))}
        </div>
      )}

      {items.length > 0 && nextCursor ? (
        <div ref={sentinelRef} className="h-px w-full" aria-hidden />
      ) : null}

      {loadingMore ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Loading more…
        </p>
      ) : null}

      {error ? (
        <div className="py-4 text-center">
          <p className="text-sm text-destructive">{error}</p>
          <button
            type="button"
            onClick={() => void loadMore()}
            className="mt-2 text-xs font-medium text-primary underline-offset-4 hover:underline"
          >
            Try again
          </button>
        </div>
      ) : null}
    </div>
  )
}
