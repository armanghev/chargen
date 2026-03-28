'use client'

import { useMemo, useState } from 'react'
import { CharacterCard } from '@/components/character-card'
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
  const [activeTraits, setActiveTraits] = useState<string[]>([])

  const allTraits = useMemo(() => {
    const set = new Set<string>()
    characters.forEach((c) => c.traits.forEach((t) => set.add(t)))
    return Array.from(set).sort()
  }, [characters])

  const filtered = useMemo(
    () => filterCharactersByTraits(characters, activeTraits),
    [characters, activeTraits]
  )

  function toggleTrait(trait: string) {
    setActiveTraits((prev) =>
      prev.includes(trait) ? prev.filter((t) => t !== trait) : [...prev, trait]
    )
  }

  return (
    <div>
      {allTraits.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-6">
          <span className="text-xs text-muted-foreground">Filter by trait:</span>
          {allTraits.map((t) => (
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
              onClick={() => setActiveTraits([])}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors ml-1"
            >
              Clear all
            </button>
          )}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="py-12 text-center">
          {activeTraits.length > 0 ? (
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
          ) : (
            <p className="text-sm text-muted-foreground">
              No characters match these traits
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filtered.map((c) => (
            <CharacterCard key={c.id} {...c} projectId={projectId} />
          ))}
        </div>
      )}
    </div>
  )
}
