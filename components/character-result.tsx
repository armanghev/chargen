'use client'

import Link from 'next/link'
import type { GenerateResult } from '@/app/(app)/projects/[id]/generate/actions'

type Props = {
  result: GenerateResult
  projectId: string
}

export function CharacterResult({ result, projectId }: Props) {
  return (
    <div className="space-y-4">
      <div className="relative aspect-square rounded-xl overflow-hidden bg-neutral-800">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={result.imageUrl}
          alt={result.name}
          className="w-full h-full object-cover"
        />
      </div>

      <div>
        <h2 className="text-xl font-bold text-white">{result.name}</h2>
        <div className="flex flex-wrap gap-2 mt-2">
          {result.traits.map((t) => (
            <span
              key={t}
              className="px-2 py-0.5 bg-indigo-900/50 border border-indigo-700 text-indigo-300 rounded-full text-xs"
            >
              {t}
            </span>
          ))}
        </div>
        <p className="text-xs text-neutral-500 mt-3 line-clamp-3">
          {result.promptUsed}
        </p>
      </div>

      <p className="text-sm text-emerald-400/90">Saved to this project.</p>

      <Link
        href={`/projects/${projectId}/characters/${result.characterId}`}
        className="block w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium text-center transition-colors"
      >
        Open character
      </Link>
    </div>
  )
}
