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

type Props = {
  idPrefix: string
  searchQuery: string
  onSearchChange: (value: string) => void
  onClearSearch: () => void
  traitsForChips: string[]
  activeTraits: string[]
  onToggleTrait: (trait: string) => void
  onClearTraits: () => void
}

export function GallerySearchTraitToolbar({
  idPrefix,
  searchQuery,
  onSearchChange,
  onClearSearch,
  traitsForChips,
  activeTraits,
  onToggleTrait,
  onClearTraits,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const traitFilterShellRef = useRef<HTMLDivElement>(null)
  const traitPopoverSearchRef = useRef<HTMLInputElement>(null)
  const traitFilterTriggerRef = useRef<HTMLButtonElement>(null)

  const [traitPopoverOpen, setTraitPopoverOpen] = useState(false)
  const [traitPopoverSearch, setTraitPopoverSearch] = useState('')

  const traitsInPopover = useMemo(() => {
    const q = traitPopoverSearch.trim().toLowerCase()
    if (!q) return traitsForChips
    return traitsForChips.filter((t) => t.toLowerCase().includes(q))
  }, [traitsForChips, traitPopoverSearch])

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
    queueMicrotask(() => traitFilterTriggerRef.current?.focus())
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

  const hasSearch = searchQuery.trim().length > 0
  const searchInputId = `${idPrefix}-gallery-search`
  const traitPopoverSearchId = `${idPrefix}-trait-popover-search`
  const traitPopoverId = `${idPrefix}-trait-popover`

  return (
    <div className="mb-6 flex flex-col gap-2">
      <label
        htmlFor={searchInputId}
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
            id={searchInputId}
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by title or tag…"
            autoComplete="off"
            className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          {hasSearch && (
            <button
              type="button"
              onClick={() => {
                onClearSearch()
                inputRef.current?.focus()
              }}
              className="shrink-0 rounded-lg border border-border bg-muted px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted/80"
            >
              Clear
            </button>
          )}
        </div>
        {traitsForChips.length > 0 && (
          <div className="relative shrink-0">
            <button
              ref={traitFilterTriggerRef}
              type="button"
              aria-expanded={traitPopoverOpen}
              aria-haspopup="dialog"
              aria-controls={traitPopoverId}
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
              Tags
              {activeTraits.length > 0 && (
                <span className="min-w-[1.25rem] rounded-full bg-primary px-1.5 py-0.5 text-center text-[10px] font-semibold text-primary-foreground">
                  {activeTraits.length}
                </span>
              )}
            </button>
            {traitPopoverOpen && (
              <div
                id={traitPopoverId}
                role="dialog"
                aria-label="Filter by tag"
                className="trait-filter-popover-animate absolute right-0 top-[calc(100%+0.35rem)] z-50 w-[min(100vw-1.25rem,22rem)] origin-top-right rounded-xl border border-border bg-card p-0 shadow-xl ring-1 ring-foreground/[0.04]"
              >
                <div className="border-b border-border/70 px-3 py-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Refine gallery
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground/90">
                    {traitsInPopover.length === traitsForChips.length
                      ? `${traitsForChips.length} tag${traitsForChips.length === 1 ? '' : 's'} in view`
                      : `${traitsInPopover.length} match${traitsInPopover.length === 1 ? '' : 'es'}`}
                  </p>
                </div>
                <div className="p-3 pb-2">
                  <label
                    htmlFor={traitPopoverSearchId}
                    className="sr-only"
                  >
                    Search tags
                  </label>
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/70"
                      aria-hidden
                    />
                    <input
                      ref={traitPopoverSearchRef}
                      id={traitPopoverSearchId}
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
                        No tags match that filter. Try another term or clear the
                        field.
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
                                  onClick={() => onToggleTrait(t)}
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
                      onClick={() => onClearTraits()}
                      className="h-10 w-full rounded-lg border border-border bg-muted/40 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:border-accent/40 hover:bg-accent/10 hover:text-accent motion-reduce:transition-none"
                    >
                      Clear all tags
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
