'use client'

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

type Ctx = {
  generating: boolean
  setGenerating: (v: boolean) => void
}

const ProjectGenerationContext = createContext<Ctx | null>(null)

export function ProjectGenerationProvider({ children }: { children: ReactNode }) {
  const [generating, setGenerating] = useState(false)
  const value = useMemo(
    () => ({ generating, setGenerating }),
    [generating]
  )
  return (
    <ProjectGenerationContext.Provider value={value}>
      {children}
    </ProjectGenerationContext.Provider>
  )
}

export function useProjectGeneration(): Ctx {
  const ctx = useContext(ProjectGenerationContext)
  if (!ctx) {
    throw new Error(
      'useProjectGeneration must be used within ProjectGenerationProvider'
    )
  }
  return ctx
}
