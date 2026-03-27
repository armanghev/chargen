import Link from 'next/link'
import { DeleteProjectButton } from './delete-project-button'

type Props = {
  id: string
  name: string
  description?: string | null
  characterCount: number
  createdAt: Date
}

export function ProjectCard({
  id,
  name,
  description,
  characterCount,
  createdAt,
}: Props) {
  return (
    <div className="relative group bg-neutral-900 border border-neutral-800 rounded-lg p-5 hover:border-neutral-700 transition-colors">
      <Link href={`/projects/${id}`} className="block">
        <h3 className="font-semibold text-white text-lg mb-1">{name}</h3>
        {description && (
          <p className="text-neutral-400 text-sm mb-3 line-clamp-2">
            {description}
          </p>
        )}
        <div className="flex items-center gap-3 text-xs text-neutral-500">
          <span>
            {characterCount} character{characterCount !== 1 ? 's' : ''}
          </span>
          <span>·</span>
          <span>{new Date(createdAt).toLocaleDateString()}</span>
        </div>
      </Link>
      <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
        <DeleteProjectButton projectId={id} projectName={name} />
      </div>
    </div>
  )
}
