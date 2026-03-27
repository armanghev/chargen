import Image from 'next/image'

import { LANDING_EXAMPLE_IMAGE_SRCS } from './example-images'
import { PortraitPlaceholder } from './portrait-placeholder'

const MOCK_PROJECT = {
  name: 'Inky & crew',
  description: 'Mascot, guides, and marketing variants in one cast.',
} as const

const MOCK_TRAITS = ['curious', 'warm', 'storybook'] as const

const MOCK_CHARACTERS: {
  name: string
  traits: string[]
  isVariant: boolean
  imageIndex: 0 | 1 | 2 | 3 | null
}[] = [
  {
    name: 'Inky',
    traits: ['curious', 'warm', 'keeper of threads'],
    isVariant: false,
    imageIndex: 0,
  },
  {
    name: 'Inky — focused',
    traits: ['thinking', 'playful brow'],
    isVariant: true,
    imageIndex: 1,
  },
  {
    name: 'Inky — welcoming',
    traits: ['open smile', 'guide'],
    isVariant: true,
    imageIndex: 2,
  },
  {
    name: 'Inky — inspired',
    traits: ['three-quarter', 'golden hour', 'laughing'],
    isVariant: true,
    imageIndex: 3,
  },
]

function MiniCharacterCard({
  name,
  traits,
  isVariant,
  imageSrc,
}: {
  name: string
  traits: string[]
  isVariant: boolean
  imageSrc: string | null
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="relative aspect-square overflow-hidden bg-muted">
        {isVariant && (
          <span className="absolute left-1 top-1 z-10 rounded border border-amber-700/50 bg-black/60 px-1.5 py-0.5 text-[8px] font-medium text-amber-200/95 lg:left-1.5 lg:top-1.5 lg:text-[9px]">
            Variant
          </span>
        )}
        {imageSrc ? (
          <Image
            src={imageSrc}
            alt=""
            width={1024}
            height={1024}
            quality={92}
            priority
            className="h-full w-full object-cover"
            sizes="(max-width: 1023px) 42vw, 148px"
          />
        ) : (
          <PortraitPlaceholder className="h-full w-full" />
        )}
      </div>
      <div className="p-1.5 lg:p-2">
        <h3 className="line-clamp-2 text-[10px] font-semibold leading-tight text-foreground lg:text-[11px]">
          {name}
        </h3>
        <div className="mt-1 flex flex-wrap gap-0.5 lg:mt-1.5">
          {traits.slice(0, 2).map((t) => (
            <span
              key={t}
              className="rounded-full border border-border/60 bg-background/80 px-1 py-px text-[8px] text-muted-foreground lg:px-1.5 lg:text-[9px]"
            >
              {t}
            </span>
          ))}
          {traits.length > 2 && (
            <span className="text-[9px] text-muted-foreground">+{traits.length - 2}</span>
          )}
        </div>
      </div>
    </div>
  )
}

export function HeroProjectPreview() {
  return (
    <div
      className="landing-float w-full max-w-[min(100%,22rem)] select-none lg:max-w-none"
      role="region"
      aria-label="Sample project workspace with a character grid, matching the CharGen app layout"
    >
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[8px_14px_0_color-mix(in_oklab,var(--primary)_10%,transparent)] ring-1 ring-black/4 dark:ring-white/6 lg:rounded-lg lg:shadow-[10px_18px_0_color-mix(in_oklab,var(--primary)_10%,transparent)]">
        <div
          className="flex items-center gap-2 border-b border-border/80 bg-muted/50 px-3 py-2 lg:px-3 lg:py-2"
          aria-hidden
        >
          <span className="size-2 shrink-0 rounded-full bg-[#ff5f57]/90" />
          <span className="size-2 shrink-0 rounded-full bg-[#febc2e]/90" />
          <span className="size-2 shrink-0 rounded-full bg-[#28c840]/85" />
          <span className="ml-1 min-w-0 truncate font-(family-name:--font-lora) text-[10px] text-muted-foreground lg:text-[11px]">
            CharGen — project
          </span>
        </div>

        <div className="border-b border-border/80 bg-muted/40 px-3 py-2.5 lg:px-4 lg:py-3">
          <p className="font-(family-name:--font-lora) text-[11px] text-muted-foreground lg:text-sm">
            <span className="text-muted-foreground/90">Projects</span>
            <span className="mx-1.5 text-muted-foreground/50">/</span>
            <span className="text-foreground/85">{MOCK_PROJECT.name}</span>
          </p>
        </div>

        <div className="px-3 pb-2 pt-3 sm:px-4 lg:px-5 lg:pb-3 lg:pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="font-(family-name:--font-syne) text-lg font-bold leading-tight tracking-tight text-foreground lg:text-xl">
                {MOCK_PROJECT.name}
              </h2>
              <p className="mt-0.5 font-(family-name:--font-lora) text-[11px] leading-snug text-muted-foreground lg:text-sm">
                {MOCK_PROJECT.description}
              </p>
            </div>
            <span
              className="shrink-0 rounded-lg bg-primary px-2.5 py-1.5 font-(family-name:--font-syne) text-[10px] font-semibold text-primary-foreground shadow-sm lg:px-4 lg:py-2 lg:text-xs"
              aria-hidden
            >
              Generate New
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5 lg:mt-4">
            <span className="font-(family-name:--font-lora) text-[10px] text-muted-foreground lg:text-xs">
              Filter by trait:
            </span>
            {MOCK_TRAITS.map((t) => (
              <span
                key={t}
                className="rounded-full border border-border/70 bg-background/90 px-2 py-0.5 font-(family-name:--font-syne) text-[9px] font-medium text-muted-foreground lg:px-2.5 lg:text-[10px]"
              >
                {t}
              </span>
            ))}
          </div>
        </div>

        <div className="border-t border-border/60 bg-[color-mix(in_oklab,var(--card)_92%,var(--muted))] px-3 py-3 sm:px-4 lg:px-5 lg:py-4">
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-2.5">
            {MOCK_CHARACTERS.map((c) => (
              <MiniCharacterCard
                key={c.name}
                name={c.name}
                traits={c.traits}
                isVariant={c.isVariant}
                imageSrc={
                  c.imageIndex !== null
                    ? (LANDING_EXAMPLE_IMAGE_SRCS[c.imageIndex] ?? null)
                    : null
                }
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
