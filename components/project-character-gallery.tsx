'use client'

import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { CharacterCard } from '@/components/character-card'
import { GeneratingCharacterCard } from '@/components/generating-character-card'
import { GallerySearchTraitToolbar } from '@/components/gallery-search-trait-toolbar'
import { ProjectGalleryEmpty } from '@/components/project-gallery-empty'
import { useProjectGeneration } from '@/components/project-generation-context'
import { filterCharactersBySearchQuery } from '@/lib/character-search-filter'
import { filterCharactersByTraits } from '@/lib/character-trait-filter'

export type ProjectGalleryCharacter = {
  id: string
  projectId: string
  name: string
  traits: string[]
  imageUrl: string
  createdAt: Date
  isVariant?: boolean
}

type Props = {
  characters: ProjectGalleryCharacter[]
  projectId: string
}

/** Renders the full character grid with optional trait chips. Virtualise if projects routinely exceed ~200 cards. */
export function ProjectCharacterGallery({ characters, projectId }: Props) {
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()
  const { generating } = useProjectGeneration()

  const qFromUrl = searchParams.get('q') ?? ''
  const [searchQuery, setSearchQuery] = useState(qFromUrl)

  useEffect(() => {
    setSearchQuery(qFromUrl)
  }, [qFromUrl])

  const [activeTraits, setActiveTraits] = useState<string[]>([])

  const searchFiltered = useMemo(
    () => filterCharactersBySearchQuery(characters, searchQuery),
    [characters, searchQuery]
  )

  /** Trait chips reflect the current search only — traits present on at least one search hit. */
  const traitsForChips = useMemo(() => {
    const set = new Set<string>()
    searchFiltered.forEach((c) => c.traits.forEach((t) => set.add(t)))
    return Array.from(set).sort()
  }, [searchFiltered])

  useEffect(() => {
    const available = new Set(traitsForChips)
    setActiveTraits((prev) => {
      const next = prev.filter((t) => available.has(t))
      return next.length === prev.length ? prev : next
    })
  }, [traitsForChips])

  const filtered = useMemo(
    () => filterCharactersByTraits(searchFiltered, activeTraits),
    [searchFiltered, activeTraits]
  )

  /** Scroll to the generating skeleton as soon as the user starts generation (not after the image returns). */
  useLayoutEffect(() => {
    if (!generating) return

    let cancelled = false
    let attempts = 0
    const maxAttempts = 40

    function tryScroll() {
      if (cancelled) return
      const el = document.getElementById('gallery-generating-slot')
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
      attempts += 1
      if (attempts < maxAttempts) {
        requestAnimationFrame(tryScroll)
      }
    }

    tryScroll()
    return () => {
      cancelled = true
    }
  }, [generating])

  const hasSearch = searchQuery.trim().length > 0

  if (characters.length === 0 && !generating) {
    return <ProjectGalleryEmpty projectId={projectId} />
  }

  if (characters.length === 0 && generating) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        <GeneratingCharacterCard />
      </div>
    )
  }

  function pushQueryToUrl(nextRaw: string) {
    const params = new URLSearchParams(searchParams.toString())
    const trimmed = nextRaw.trim()
    if (trimmed === '') {
      params.delete('q')
    } else {
      params.set('q', trimmed)
    }
    const qs = params.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  function clearSearch() {
    setSearchQuery('')
    pushQueryToUrl('')
  }

  return (
    <div>
      <GallerySearchTraitToolbar
        idPrefix={`project-${projectId}`}
        searchQuery={searchQuery}
        onSearchChange={(value) => {
          setSearchQuery(value)
          pushQueryToUrl(value)
        }}
        onClearSearch={clearSearch}
        traitsForChips={traitsForChips}
        activeTraits={activeTraits}
        onToggleTrait={(trait) =>
          setActiveTraits((prev) =>
            prev.includes(trait)
              ? prev.filter((t) => t !== trait)
              : [...prev, trait]
          )
        }
        onClearTraits={() => setActiveTraits([])}
      />

      {filtered.length === 0 && !generating ? (
        <div className="py-12 text-center">
          {hasSearch && activeTraits.length === 0 ? (
            <div className="mx-auto max-w-sm space-y-4">
              <p className="text-sm text-muted-foreground">
                No matches for your search. Try a different term or clear the
                search to see everyone in this project.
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
                No characters match these filters. Try removing a trait or clear
                filters to see everyone in this project.
              </p>
              <button
                type="button"
                onClick={() => setActiveTraits([])}
                className="inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Clear filters
              </button>
              <p className="text-xs text-muted-foreground">
                Tip: fewer selected traits means more matches (characters need all
                selected traits).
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
                  onClick={() => setActiveTraits([])}
                  className="inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Clear trait filters
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No characters match these traits
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {generating && <GeneratingCharacterCard key="__generating__" />}
          {filtered.map((c) => (
            <CharacterCard
              key={c.id}
              {...c}
              projectId={projectId}
              activeTraitFilters={
                activeTraits.length > 0 ? activeTraits : undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  )
}
