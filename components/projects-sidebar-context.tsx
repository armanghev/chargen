'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  startTransition,
  type ReactNode,
} from 'react'

const STORAGE_KEY = 'chargen-projects-sidebar-collapsed'

/** Tailwind width classes — keep in sync with `ProjectsSidebar` and generator spacer. */
export const PROJECTS_SIDEBAR_WIDTH_EXPANDED = 'w-60'
export const PROJECTS_SIDEBAR_WIDTH_COLLAPSED = 'w-14'

/** Use on the sidebar aside and any spacer that mirrors its width so they animate in lockstep. */
export const PROJECTS_SIDEBAR_WIDTH_TRANSITION =
  'transition-[width] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none'

type Ctx = {
  collapsed: boolean
  setCollapsed: (next: boolean) => void
  toggleCollapsed: () => void
}

const ProjectsSidebarContext = createContext<Ctx | null>(null)

export function ProjectsSidebarProvider({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsedState] = useState(false)

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) === '1') {
        startTransition(() => setCollapsedState(true))
      }
    } catch {
      /* ignore */
    }
  }, [])

  const setCollapsed = useCallback((next: boolean) => {
    setCollapsedState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
    } catch {
      /* ignore */
    }
  }, [])

  const toggleCollapsed = useCallback(() => {
    setCollapsedState((c) => {
      const next = !c
      try {
        localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
      } catch {
        /* ignore */
      }
      return next
    })
  }, [])

  const value = useMemo(
    () => ({ collapsed, setCollapsed, toggleCollapsed }),
    [collapsed, setCollapsed, toggleCollapsed]
  )

  return (
    <ProjectsSidebarContext.Provider value={value}>{children}</ProjectsSidebarContext.Provider>
  )
}

export function useProjectsSidebar(): Ctx {
  const ctx = useContext(ProjectsSidebarContext)
  if (!ctx) {
    throw new Error('useProjectsSidebar must be used within ProjectsSidebarProvider')
  }
  return ctx
}

/** For components that may render outside the projects layout (safe default). */
export function useProjectsSidebarOptional(): Ctx | null {
  return useContext(ProjectsSidebarContext)
}
