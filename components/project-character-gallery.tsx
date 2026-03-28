'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Check, ListFilter, Search, SearchX } from 'lucide-react'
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
  const traitFilterShellRef = useRef<HTMLDivElement>(null)
  const traitPopoverSearchRef = useRef<HTMLInputElement>(null)
  const { generating } = useProjectGeneration()

  const [traitPopoverOpen, setTraitPopoverOpen] = useState(false)
  const [traitPopoverSearch, setTraitPopoverSearch] = useState('')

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

  const traitsInPopover = useMemo(() => {
    const q = traitPopoverSearch.trim().toLowerCase()
    if (!q) return traitsForChips
    return traitsForChips.filter((t) => t.toLowerCase().includes(q))
  }, [traitsForChips, traitPopoverSearch])

  /** Alphabetical sections so long lists scan as a compact grid, not one ragged column. */
  const traitsGrouped = useMemo(() => {
    const groups = new Map<string, string[]>()
    for (const t of traitsInPopover) {
      const raw = t.trim()
      const ch = raw.charAt(0)
      const key = /[A-Za-z]/.test(ch) ? ch.toUpperCase() : '#'
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)!.push(t)
    }
    const keys = [...groups.keys()].sort((a, b) => {
      if (a === '#') return 1
      if (b === '#') return -1
      return a.localeCompare(b, undefined, { sensitivity: 'base' })
    })
    return keys.map((letter) => ({
      letter,
      traits: (groups.get(letter) ?? [])
        .slice()
        .sort((x, y) =>
          x.localeCompare(y, undefined, { sensitivity: 'base' })
        ),
    }))
  }, [traitsInPopover])

  const closeTraitPopover = useCallback(() => {
    setTraitPopoverOpen(false)
    setTraitPopoverSearch('')
  }, [])

  useEffect(() => {
    if (!traitPopoverOpen) return
    const fn = (e: Event) => {
      const target = e.target
      if (!(target instanceof Node)) return
      if (traitFilterShellRef.current?.contains(target)) return
      closeTraitPopover()
    }
    document.addEventListener('pointerdown', fn, true)
    return () => document.removeEventListener('pointerdown', fn, true)
  }, [traitPopoverOpen, closeTraitPopover])

  useEffect(() => {
    if (!traitPopoverOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeTraitPopover()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [traitPopoverOpen, closeTraitPopover])

  useLayoutEffect(() => {
    if (!traitPopoverOpen) return
    traitPopoverSearchRef.current?.focus()
  }, [traitPopoverOpen])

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
      <div className="mb-6 flex flex-col gap-2">
        <label
          htmlFor="character-gallery-search"
          className="text-xs font-medium text-muted-foreground"
        >
          Search
        </label>
        <div
          ref={traitFilterShellRef}
          className="flex w-full items-center gap-2"
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <input
              ref={inputRef}
              id="character-gallery-search"
              type="search"
              value={searchQuery}
              onChange={handleSearchChange}
              placeholder="Search by name or trait…"
              autoComplete="off"
              className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          {traitsForChips.length > 0 && (
            <div className="relative shrink-0">
              <button
                type="button"
                aria-expanded={traitPopoverOpen}
                aria-haspopup="dialog"
                aria-controls="character-gallery-trait-popover"
                onClick={() => {
                  if (traitPopoverOpen) closeTraitPopover()
                  else setTraitPopoverOpen(true)
                }}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors duration-150 motion-reduce:transition-none ${
                  activeTraits.length > 0
                    ? 'border-primary bg-primary/10 text-foreground ring-1 ring-primary/25'
                    : 'border-border bg-muted text-foreground hover:bg-muted/80 active:bg-muted'
                }`}
              >
                <ListFilter className="size-3.5 shrink-0 opacity-70" aria-hidden />
                Traits
                {activeTraits.length > 0 && (
                  <span className="min-w-[1.25rem] rounded-full bg-primary px-1.5 py-0.5 text-center text-[10px] font-semibold text-primary-foreground">
                    {activeTraits.length}
                  </span>
                )}
              </button>
              {traitPopoverOpen && (
                <div
                  id="character-gallery-trait-popover"
                  role="dialog"
                  aria-label="Filter by trait"
                  className="trait-filter-popover-animate absolute right-0 top-[calc(100%+0.35rem)] z-50 w-[min(100vw-1.25rem,22rem)] origin-top-right rounded-xl border border-border bg-card p-0 shadow-xl ring-1 ring-foreground/[0.04]"
                >
                  <div className="border-b border-border/70 px-3 py-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      Refine roster
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground/90">
                      {traitsInPopover.length === traitsForChips.length
                        ? `${traitsForChips.length} trait${traitsForChips.length === 1 ? '' : 's'} in view`
                        : `${traitsInPopover.length} match${traitsInPopover.length === 1 ? '' : 'es'}`}
                    </p>
                  </div>
                  <div className="p-3 pb-2">
                    <label
                      htmlFor="character-gallery-trait-popover-search"
                      className="sr-only"
                    >
                      Search traits
                    </label>
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/70"
                        aria-hidden
                      />
                      <input
                        ref={traitPopoverSearchRef}
                        id="character-gallery-trait-popover-search"
                        type="search"
                        value={traitPopoverSearch}
                        onChange={(e) => setTraitPopoverSearch(e.target.value)}
                        placeholder="Filter this list…"
                        autoComplete="off"
                        className="h-10 w-full rounded-lg border border-border/80 bg-input/90 pl-9 pr-3 text-sm text-foreground shadow-inner shadow-foreground/[0.02] placeholder:text-muted-foreground/80 transition-[border-color,box-shadow] duration-150 focus-visible:border-ring/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 motion-reduce:transition-none"
                      />
                    </div>
                  </div>
                  <div className="mx-3 mb-1 max-h-[min(52vh,15.5rem)] overflow-y-auto overscroll-contain rounded-lg border border-border/50 bg-muted/25 p-2 ring-1 ring-inset ring-foreground/[0.03]">
                    {traitsInPopover.length === 0 ? (
                      <div className="flex flex-col items-center gap-2 py-8 text-center">
                        <SearchX
                          className="size-8 text-muted-foreground/45"
                          strokeWidth={1.25}
                          aria-hidden
                        />
                        <p className="max-w-[14rem] text-xs leading-relaxed text-muted-foreground">
                          No traits match that filter. Try another term or clear
                          the field.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {traitsGrouped.map(({ letter, traits: groupTraits }) => (
                          <div key={letter}>
                            <div className="sticky top-0 z-[1] -mx-1 mb-1.5 bg-gradient-to-b from-muted/90 from-85% to-transparent px-1 pb-0.5 pt-0.5 backdrop-blur-[2px]">
                              <span className="inline-block text-[10px] font-bold tabular-nums text-muted-foreground/80">
                                {letter === '#' ? 'Other' : letter}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              {groupTraits.map((t) => {
                                const on = activeTraits.includes(t)
                                return (
                                  <button
                                    key={t}
                                    type="button"
                                    onClick={() => toggleTrait(t)}
                                    className={`flex min-h-11 w-full items-center gap-2 rounded-lg border px-2 py-2 text-left text-xs font-medium leading-tight transition-[background-color,border-color,transform,box-shadow] duration-150 motion-reduce:transition-none ${
                                      on
                                        ? 'border-primary/45 bg-primary/12 text-foreground shadow-sm ring-1 ring-primary/15'
                                        : 'border-border/60 bg-card/90 text-foreground/90 hover:border-border hover:bg-card active:scale-[0.99] motion-reduce:active:scale-100'
                                    } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-card`}
                                  >
                                    <span className="min-w-0 flex-1 truncate">
                                      {t}
                                    </span>
                                    {on ? (
                                      <Check
                                        className="size-3.5 shrink-0 text-primary"
                                        strokeWidth={2.5}
                                        aria-hidden
                                      />
                                    ) : (
                                      <span
                                        className="size-3.5 shrink-0 rounded-sm border border-dashed border-muted-foreground/25"
                                        aria-hidden
                                      />
                                    )}
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  {activeTraits.length > 0 && (
                    <div className="border-t border-border/60 p-3 pt-2">
                      <button
                        type="button"
                        onClick={() => clearTraits()}
                        className="h-10 w-full rounded-lg border border-border bg-muted/40 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:border-accent/40 hover:bg-accent/10 hover:text-accent motion-reduce:transition-none"
                      >
                        Clear all traits
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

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
