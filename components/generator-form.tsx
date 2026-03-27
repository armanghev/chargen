'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import {
  generateSimpleAction,
  generateAdvancedAction,
  type GenerateResult,
  type ModelKey,
} from '@/app/(app)/projects/[id]/generate/actions'
import { CharacterResult } from './character-result'

const MODEL_OPTIONS: { key: ModelKey; label: string; description: string }[] = [
  { key: 'flash', label: 'Flash', description: 'Fast & cheap' },
  { key: 'standard', label: 'Standard', description: 'Balanced' },
  { key: 'pro', label: 'Pro', description: 'Highest quality' },
]

export function GeneratorForm({ projectId }: { projectId: string }) {
  const [mode, setMode] = useState<'simple' | 'advanced'>('simple')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<GenerateResult | null>(null)

  const [description, setDescription] = useState('')
  const [imagePrompt, setImagePrompt] = useState('')
  const [charName, setCharName] = useState('')
  const [traitsRaw, setTraitsRaw] = useState('')
  const [modelKey, setModelKey] = useState<ModelKey>('flash')

  async function handleGenerate() {
    setLoading(true)
    setResult(null)
    try {
      let res: GenerateResult
      if (mode === 'simple') {
        if (!description.trim()) {
          toast.error('Enter a description')
          return
        }
        res = await generateSimpleAction(projectId, description.trim())
      } else {
        if (!imagePrompt.trim() || !charName.trim()) {
          toast.error('Prompt and name are required')
          return
        }
        res = await generateAdvancedAction(
          projectId,
          imagePrompt.trim(),
          charName.trim(),
          traitsRaw,
          modelKey
        )
      }
      setResult(res)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Generation failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      <div className="space-y-6">
        <div className="flex bg-neutral-800 rounded-lg p-1 gap-1">
          {(['simple', 'advanced'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`flex-1 py-1.5 rounded-md text-sm font-medium transition-colors capitalize ${
                mode === m
                  ? 'bg-indigo-600 text-white'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {mode === 'simple' ? (
          <div className="space-y-3">
            <label className="block text-sm text-neutral-400">
              Describe your character
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-indigo-500 resize-none"
              placeholder="A stoic elven archer with a mysterious past..."
            />
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-neutral-400 mb-1">
                Image prompt
              </label>
              <textarea
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                rows={4}
                className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-indigo-500 resize-none"
                placeholder="Detailed portrait prompt..."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm text-neutral-400 mb-1">
                  Name
                </label>
                <input
                  value={charName}
                  onChange={(e) => setCharName(e.target.value)}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-indigo-500"
                  placeholder="Aria Voss"
                />
              </div>
              <div>
                <label className="block text-sm text-neutral-400 mb-1">
                  Traits (comma-separated)
                </label>
                <input
                  value={traitsRaw}
                  onChange={(e) => setTraitsRaw(e.target.value)}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-indigo-500"
                  placeholder="brave, witty, loyal"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm text-neutral-400 mb-2">
                Model
              </label>
              <div className="grid grid-cols-3 gap-2">
                {MODEL_OPTIONS.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setModelKey(m.key)}
                    className={`p-2 rounded-lg border text-left transition-colors ${
                      modelKey === m.key
                        ? 'border-indigo-500 bg-indigo-900/30'
                        : 'border-neutral-700 hover:border-neutral-600'
                    }`}
                  >
                    <div className="text-sm font-medium text-white">
                      {m.label}
                    </div>
                    <div className="text-xs text-neutral-500">{m.description}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading}
          className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              Generating…
            </>
          ) : (
            'Generate Character'
          )}
        </button>
      </div>

      <div>
        {result ? (
          <CharacterResult result={result} projectId={projectId} />
        ) : (
          <div className="aspect-square rounded-xl bg-neutral-900 border border-neutral-800 border-dashed flex items-center justify-center text-neutral-600 text-sm">
            Your character will appear here
          </div>
        )}
      </div>
    </div>
  )
}
