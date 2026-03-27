import { LANDING_EXAMPLE_IMAGE_SRCS } from './example-images'
import { LandingCharacterPreview } from './landing-character-preview'

const EXAMPLES = [
  {
    name: 'Inky',
    traits: ['curious', 'warm', 'keeper of threads'],
    isVariant: false,
    alt: 'Inky, CharGen’s storybook mascot — curious eyes, warm parchment-and-ink palette',
  },
  {
    name: 'Inky — focused',
    traits: ['thinking', 'playful brow', 'creator mode'],
    isVariant: true,
    alt: 'Variant of Inky looking thoughtful and focused, playful raised eyebrow',
  },
  {
    name: 'Inky — welcoming',
    traits: ['open smile', 'guide', 'onboarding'],
    isVariant: true,
    alt: 'Variant of Inky with a welcoming smile and relaxed eyes, helper expression',
  },
] as const

export function LandingExampleShowcase() {
  return (
    <section className="border-t border-border px-5 py-16 sm:px-8 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <div className="landing-reveal max-w-2xl">
          <p className="font-(family-name:--font-lora) text-sm font-medium italic text-muted-foreground">
            Example — not a live generation
          </p>
          <h2 className="mt-2 font-(family-name:--font-syne) text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            One brief, one lineage — meet Inky.
          </h2>
          <p className="mt-3 font-(family-name:--font-lora) text-muted-foreground">
            CharGen’s mascot started as a single storybook prompt; variants keep the same identity
            while you tune expression for guides, empty states, and marketing.
          </p>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.4fr)] lg:items-stretch lg:gap-8">
          <div className="landing-reveal flex flex-col justify-center">
            <div className="rounded-md border border-border bg-card p-6 shadow-[6px_8px_0_color-mix(in_oklab,var(--primary)_8%,transparent)]">
              <p className="font-(family-name:--font-syne) text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
                Prompt
              </p>
              <blockquote className="mt-4 font-(family-name:--font-lora) text-base leading-relaxed text-foreground">
                <span className="text-muted-foreground">CharGen brand mascot.</span> Friendly cartoon
                portrait, head and shoulders, storybook / manuscript mood: warm parchment cream,
                ink-brown linework, subtle terracotta wax-seal accent. Curious kind eyes, simple
                rounded shapes; tiny quill or folded manuscript detail. Flat color, soft cel shading,
                bold outline — readable at app-icon size.
              </blockquote>
            </div>
          </div>

          <div
            className="landing-reveal flex flex-col items-center justify-center lg:min-w-12"
            aria-hidden
          >
            <span className="font-(family-name:--font-syne) text-lg font-bold text-accent lg:text-2xl">
              →
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-3">
            {EXAMPLES.map((ex, i) => (
              <div
                key={ex.name}
                className="landing-reveal"
                style={{ transitionDelay: `${60 + i * 80}ms` }}
              >
                <LandingCharacterPreview
                  name={ex.name}
                  traits={[...ex.traits]}
                  isVariant={ex.isVariant}
                  imageSrc={LANDING_EXAMPLE_IMAGE_SRCS[i] ?? null}
                  alt={ex.alt}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
