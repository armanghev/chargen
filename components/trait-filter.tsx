'use client'

import { useState, useMemo } from 'react'
import { CharacterCard } from './character-card'

type Character = {
  id: string
  projectId: string
  name: string
  traits: string[]
  imageUrl: string
  createdAt: Date
  isVariant?: boolean
}

export function TraitFilter({
  characters,
  projectId,
}: {
  characters: Character[]
  projectId: string
}) {
  const [activeTraits, setActiveTraits] = useState<string[]>([])

  const allTraits = useMemo(() => {
    const set = new Set<string>()
    characters.forEach((c) => c.traits.forEach((t) => set.add(t)))
    return Array.from(set).sort()
  }, [characters])

  const filtered = useMemo(() => {
    if (activeTraits.length === 0) return characters
    return characters.filter((c) =>
      activeTraits.every((t) => c.traits.includes(t))
    )
  }, [characters, activeTraits])

  function toggleTrait(trait: string) {
    setActiveTraits((prev) =>
      prev.includes(trait) ? prev.filter((t) => t !== trait) : [...prev, trait]
    )
  }

  return (
    <div>
      {allTraits.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-6">
          <span className="text-xs text-neutral-500">Filter by trait:</span>
          {allTraits.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => toggleTrait(t)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                activeTraits.includes(t)
                  ? 'bg-indigo-600 text-white'
                  : 'bg-neutral-800 text-neutral-400 hover:text-white'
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
              className="text-xs text-neutral-500 hover:text-white transition-colors ml-1"
            >
              Clear all
            </button>
          )}
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="text-center py-12 text-neutral-500 text-sm">
          No characters match these traits
        </p>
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
