'use client'

import Link from 'next/link'
import { useRef } from 'react'

import {
  HeroProjectPreview,
  LandingExampleShowcase,
  useRevealOnScroll,
} from '@/components/landing'

export function LandingPage() {
  const mainRef = useRef<HTMLDivElement>(null)
  useRevealOnScroll(mainRef)

  return (
    <div className="min-h-screen text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-skip-link focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>
      <header className="border-b border-border/80 bg-[color-mix(in_oklab,var(--card)_75%,transparent)] backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <span className="font-(family-name:--font-syne) text-lg font-bold tracking-tight">
            CharGen
          </span>
          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/sign-in"
              className="font-(family-name:--font-lora) text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="font-(family-name:--font-syne) rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground shadow-[0_2px_0_0_color-mix(in_oklab,var(--accent-hover)_100%,transparent)] transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_4px_12px_color-mix(in_oklab,var(--accent)_35%,transparent)] active:translate-y-0"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main ref={mainRef} id="main-content">
        <section className="relative overflow-hidden px-5 pb-20 pt-14 sm:px-8 sm:pb-28 sm:pt-20">
          <div
            className="pointer-events-none absolute -right-24 top-10 h-72 w-72 rounded-full opacity-[0.12]"
            style={{
              background:
                'radial-gradient(circle at 40% 40%, color-mix(in oklab, var(--accent) 55%, transparent), transparent 68%)',
            }}
          />
          <div className="relative mx-auto grid max-w-6xl gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:items-center lg:gap-12 xl:gap-16">
            <div>
              <p className="landing-hero-item landing-delay-1 font-(family-name:--font-lora) text-sm font-medium italic text-muted-foreground">
                AI character generation for storytellers
              </p>
              <h1 className="landing-hero-item landing-delay-2 mt-3 max-w-xl font-(family-name:--font-syne) text-[clamp(2.25rem,5vw,3.5rem)] font-extrabold leading-[1.05] tracking-tight text-primary">
                Cast the voices
                <span className="block text-foreground">your story deserves.</span>
              </h1>
              <div className="landing-hero-item landing-delay-3 mt-6 max-w-xs overflow-hidden rounded-full bg-border">
                <div className="landing-hero-line h-px w-full origin-left bg-accent" />
              </div>
              <p className="landing-hero-item landing-delay-4 mt-6 max-w-md font-(family-name:--font-lora) text-lg leading-relaxed text-muted-foreground">
                From first sketch to full families of variants—keep every portrait, trait, and
                iteration in one warm workspace built for long-form worlds.
              </p>
              <div className="landing-hero-item landing-delay-5 mt-10 flex flex-wrap items-center gap-4">
                <Link
                  href="/sign-up"
                  className="inline-flex items-center justify-center rounded-md bg-accent px-7 py-3.5 font-(family-name:--font-syne) text-base font-bold text-accent-foreground shadow-[0_3px_0_0_var(--accent-hover)] transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_8px_28px_color-mix(in_oklab,var(--accent)_38%,transparent)] active:translate-y-0 active:shadow-[0_2px_0_0_var(--accent-hover)]"
                >
                  Start free
                </Link>
                <Link
                  href="/sign-in"
                  className="font-(family-name:--font-lora) text-base text-primary underline-offset-[6px] transition-colors hover:underline"
                >
                  I already have an account
                </Link>
              </div>
            </div>

            <div className="relative flex w-full justify-center lg:justify-end lg:min-w-0">
              <HeroProjectPreview />
            </div>
          </div>
        </section>

        <LandingExampleShowcase />

        <section className="border-t border-border bg-[color-mix(in_oklab,var(--card)_55%,var(--background))] px-5 py-20 sm:px-8">
          <div className="mx-auto max-w-6xl">
            <div className="landing-reveal max-w-2xl">
              <h2 className="font-(family-name:--font-syne) text-2xl font-bold tracking-tight text-primary sm:text-3xl">
                One thread from prompt to gallery.
              </h2>
              <p className="mt-3 font-(family-name:--font-lora) text-muted-foreground">
                Organize characters like chapters: projects hold lineages, variants hold experiments,
                exports stay ready when you are.
              </p>
            </div>

            <ul className="mt-14 grid gap-10 sm:grid-cols-3 sm:gap-8">
              {[
                {
                  step: '01',
                  title: 'Brief in plain language',
                  body: 'Describe tone, era, and role—CharGen keeps the thread so you can iterate without losing the soul.',
                },
                {
                  step: '02',
                  title: 'Families, not one-offs',
                  body: 'Spin variants and related portraits in one place so your cast stays visually coherent.',
                },
                {
                  step: '03',
                  title: 'Yours to ship',
                  body: 'Download, refine, and return—your workspace is the single source of truth for every asset.',
                },
              ].map((item, i) => (
                <li
                  key={item.step}
                  className="landing-reveal border-l-2 border-accent/40 pl-6"
                  style={{ transitionDelay: `${80 + i * 70}ms` }}
                >
                  <span className="font-(family-name:--font-syne) text-xs font-extrabold tabular-nums text-accent">
                    {item.step}
                  </span>
                  <h3 className="mt-2 font-(family-name:--font-syne) text-lg font-bold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2 font-(family-name:--font-lora) text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="px-5 py-20 sm:px-8">
          <div className="landing-reveal mx-auto max-w-4xl rounded-md border border-border bg-card px-8 py-12 text-center shadow-[0_24px_0_-12px_color-mix(in_oklab,var(--primary)_10%,transparent)] sm:px-12 sm:py-16">
            <p className="font-(family-name:--font-lora) text-sm font-medium italic text-muted-foreground">
              Ready when your next scene is.
            </p>
            <h2 className="mt-3 font-(family-name:--font-syne) text-[clamp(1.65rem,3.5vw,2.25rem)] font-extrabold tracking-tight text-primary">
              Open the book on your cast today.
            </h2>
            <p className="mx-auto mt-4 max-w-lg font-(family-name:--font-lora) text-muted-foreground">
              Sign up in seconds. No credit card required to explore projects and generations.
            </p>
            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-6">
              <Link
                href="/sign-up"
                className="inline-flex min-w-[200px] items-center justify-center rounded-md bg-accent px-8 py-4 font-(family-name:--font-syne) text-lg font-bold text-accent-foreground shadow-[0_4px_0_0_var(--accent-hover)] transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_12px_36px_color-mix(in_oklab,var(--accent)_42%,transparent)] active:translate-y-0"
              >
                Create your workspace
              </Link>
              <Link
                href="/sign-in"
                className="font-(family-name:--font-lora) text-primary underline-offset-[6px] hover:underline"
              >
                Sign in instead
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border px-5 py-10 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <p className="font-(family-name:--font-lora) text-sm text-muted-foreground">
            © {new Date().getFullYear()} CharGen. Crafted for the Fable theme—warm paper, ink, and
            intent.
          </p>
          <div className="flex gap-6">
            <Link
              href="/sign-in"
              className="font-(family-name:--font-syne) text-sm font-semibold text-primary hover:text-accent"
            >
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="font-(family-name:--font-syne) text-sm font-semibold text-primary hover:text-accent"
            >
              Sign up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
