import Image from 'next/image'

import { PortraitPlaceholder } from './portrait-placeholder'

export type LandingCharacterPreviewProps = {
  name: string
  traits: string[]
  isVariant?: boolean
  /** When set, shows next/image; otherwise illustrated placeholder */
  imageSrc?: string | null
  alt: string
  className?: string
}

export function LandingCharacterPreview({
  name,
  traits,
  isVariant = false,
  imageSrc,
  alt,
  className = '',
}: LandingCharacterPreviewProps) {
  return (
    <div
      className={`overflow-hidden rounded-xl border border-border bg-card transition-shadow duration-300 hover:border-muted-foreground/25 hover:shadow-md ${className}`}
    >
      <div className="relative aspect-square overflow-hidden bg-muted">
        {isVariant && (
          <span className="absolute top-2 left-2 z-10 rounded-md border border-amber-700/50 bg-black/55 px-2 py-0.5 text-[10px] font-medium text-amber-200/95">
            Variant
          </span>
        )}
        {imageSrc ? (
          <Image
            src={imageSrc}
            alt={alt}
            width={1024}
            height={1024}
            quality={92}
            className="h-full w-full object-cover"
            sizes="(max-width: 640px) 42vw, (max-width: 1024px) 31vw, 400px"
          />
        ) : (
          <PortraitPlaceholder className="h-full w-full" />
        )}
      </div>
      <div className="p-3">
        <h3 className="mb-2 text-sm font-semibold text-foreground">{name}</h3>
        <div className="flex flex-wrap gap-1">
          {traits.map((t) => (
            <span
              key={t}
              className="rounded-full border border-border/60 bg-background/80 px-2 py-0.5 text-xs text-muted-foreground"
            >
              {t}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
