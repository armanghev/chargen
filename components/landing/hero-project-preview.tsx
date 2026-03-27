import Image from 'next/image'

import { LANDING_EXAMPLE_IMAGE_SRCS } from './example-images'
import { ManuscriptOrnament } from './manuscript-ornament'
import { PortraitPlaceholder } from './portrait-placeholder'

export function HeroProjectPreview() {
  return (
    <div className="landing-float relative w-full max-w-[min(100%,20rem)] text-primary">
      <ManuscriptOrnament className="h-auto w-full drop-shadow-sm" />
      <div className="absolute inset-0 flex items-center justify-center p-10">
        <div className="w-full rounded-sm border border-border/90 bg-card/95 p-5 shadow-[8px_12px_0_color-mix(in_oklab,var(--primary)_12%,transparent)]">
          <p className="font-(family-name:--font-syne) text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
            Project
          </p>
          <p className="mt-2 font-(family-name:--font-lora) text-sm leading-snug text-foreground">
            “Inky remembers every face in your story.”
          </p>
          <p className="mt-3 font-(family-name:--font-lora) text-muted-foreground text-xs">
            CharGen — mascot & variants
          </p>
          <div className="mt-4 flex gap-2" aria-label="Inky mascot example thumbnails">
            {LANDING_EXAMPLE_IMAGE_SRCS.map((src, i) => (
              <div
                key={`inky-thumb-${i}`}
                className="relative h-9 w-9 overflow-hidden rounded-sm ring-1 ring-border"
              >
                {src ? (
                  <Image
                    src={src}
                    alt=""
                    width={36}
                    height={36}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <PortraitPlaceholder className="h-full w-full" />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
