import Link from 'next/link'

type Props = {
  id: string
  projectId: string
  name: string
  traits: string[]
  imageUrl: string
  createdAt: Date
  /** Derived from another character in this project */
  isVariant?: boolean
}

export function CharacterCard({
  id,
  projectId,
  name,
  traits,
  imageUrl,
  createdAt,
  isVariant = false,
}: Props) {
  return (
    <div
      id={`character-card-${id}`}
      className="scroll-mt-[max(5rem,env(safe-area-inset-top))]"
    >
      <Link
        href={`/projects/${projectId}/characters/${id}`}
        className="group block bg-card border border-border rounded-xl overflow-hidden hover:border-muted-foreground/30 transition-colors"
      >
      <div className="relative aspect-square overflow-hidden bg-muted">
        {isVariant && (
          <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-md bg-black/60 text-[10px] font-medium text-amber-200/95 border border-amber-700/50">
            Variant
          </span>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
      </div>
      <div className="p-3">
        <h3 className="font-semibold text-foreground text-sm mb-2">{name}</h3>
        <div className="grid grid-rows-2 gap-1 mb-2">
          {traits.slice(0, 3).map((t) => (
            <span
              key={t}
              className="px-2 py-0.5 bg-background/80 border border-border/60 text-muted-foreground rounded-full text-xs w-fit"
            >
              {t}
            </span>
          ))}
          {traits.length > 3 && (
            <span className="px-2 py-0.5 text-muted-foreground text-xs">
              +{traits.length - 3}
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {new Date(createdAt).toLocaleDateString()}
        </p>
      </div>
    </Link>
    </div>
  )
}
