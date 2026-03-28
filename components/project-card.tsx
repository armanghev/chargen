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
    <div className="relative group bg-card border border-border rounded-lg p-5 hover:border-muted-foreground/30 transition-colors">
      <Link href={`/projects/${id}`} className="block">
        <h3 className="font-semibold text-foreground text-lg mb-1">{name}</h3>
        {description && (
          <p className="text-muted-foreground text-sm mb-3 line-clamp-2">
            {description}
          </p>
        )}
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span>
            {characterCount} character{characterCount !== 1 ? 's' : ''}
          </span>
          <span>·</span>
          <span>{new Date(createdAt).toLocaleDateString()}</span>
        </div>
      </Link>
      <div className="absolute top-3 right-3 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
        <DeleteProjectButton projectId={id} projectName={name} />
      </div>
    </div>
  )
}
