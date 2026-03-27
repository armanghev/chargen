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
    <Link
      href={`/projects/${projectId}/characters/${id}`}
      className="group block bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden hover:border-neutral-700 transition-colors"
    >
      <div className="relative aspect-square overflow-hidden bg-neutral-800">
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
        <h3 className="font-semibold text-white text-sm mb-2">{name}</h3>
        <div className="flex flex-wrap gap-1 mb-2">
          {traits.slice(0, 3).map((t) => (
            <span
              key={t}
              className="px-2 py-0.5 bg-neutral-800 text-neutral-400 rounded-full text-xs"
            >
              {t}
            </span>
          ))}
          {traits.length > 3 && (
            <span className="px-2 py-0.5 text-neutral-600 text-xs">
              +{traits.length - 3}
            </span>
          )}
        </div>
        <p className="text-xs text-neutral-600">
          {new Date(createdAt).toLocaleDateString()}
        </p>
      </div>
    </Link>
  )
}
