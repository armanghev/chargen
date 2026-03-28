'use client'

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { CharacterCard } from '@/components/character-card'
import { GeneratingCharacterCard } from '@/components/generating-character-card'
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
  const inputRef = useRef<HTMLInputElement>(null)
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

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value
    setSearchQuery(value)
    pushQueryToUrl(value)
  }

  function clearSearch() {
    setSearchQuery('')
    pushQueryToUrl('')
    inputRef.current?.focus()
  }

  function clearTraits() {
    setActiveTraits([])
  }

  function toggleTrait(trait: string) {
    setActiveTraits((prev) =>
      prev.includes(trait) ? prev.filter((t) => t !== trait) : [...prev, trait]
    )
  }

  return (
    <div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex flex-1 flex-col gap-2 sm:max-w-md">
          <label
            htmlFor="character-gallery-search"
            className="text-xs font-medium text-muted-foreground"
          >
            Search
          </label>
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              id="character-gallery-search"
              type="search"
              value={searchQuery}
              onChange={handleSearchChange}
              placeholder="Search by name or trait…"
              autoComplete="off"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            {hasSearch && (
              <button
                type="button"
                onClick={clearSearch}
                className="shrink-0 rounded-lg border border-border bg-muted px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted/80"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {traitsForChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-6">
          <span className="text-xs text-muted-foreground">Filter by trait:</span>
          {traitsForChips.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => toggleTrait(t)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                activeTraits.includes(t)
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground'
              }`}
            >
              {t}
              {activeTraits.includes(t) && <span className="ml-1">×</span>}
            </button>
          ))}
          {activeTraits.length > 0 && (
            <button
              type="button"
              onClick={clearTraits}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors ml-1"
            >
              Clear all
            </button>
          )}
        </div>
      )}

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
                onClick={clearTraits}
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
                  onClick={clearTraits}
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
            <CharacterCard key={c.id} {...c} projectId={projectId} />
          ))}
        </div>
      )}
    </div>
  )
}
