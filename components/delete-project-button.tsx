'use client'

import { deleteProjectAction } from '@/app/(app)/dashboard/actions'
import { toast } from 'sonner'

export function DeleteProjectButton({
  projectId,
  projectName,
}: {
  projectId: string
  projectName: string
}) {
  async function handleDelete() {
    if (
      !confirm(
        `Delete "${projectName}" and all its characters? This cannot be undone.`
      )
    )
      return
    try {
      await deleteProjectAction(projectId)
      toast.success('Project deleted')
    } catch {
      toast.error('Failed to delete project')
    }
  }

  return (
    <button
      type="button"
      onClick={handleDelete}
      className="inline-flex h-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded text-muted-foreground hover:text-red-600 hover:bg-muted transition-colors touch-manipulation"
      title="Delete project"
      aria-label={`Delete project ${projectName}`}
    >
      <svg
        className="w-4 h-4"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
        />
      </svg>
    </button>
  )
}
