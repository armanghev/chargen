/** Abstract ink-on-paper portrait fill — decorative only */
export function PortraitPlaceholder({ className }: { className?: string }) {
  return (
    <div
      className={`relative overflow-hidden rounded-[inherit] bg-linear-to-br from-[color-mix(in_oklab,var(--primary)_14%,var(--muted))] via-[color-mix(in_oklab,var(--accent)_18%,var(--card))] to-[color-mix(in_oklab,var(--primary)_10%,var(--background))] ${className ?? ''}`}
    >
      <svg
        className="h-full w-full text-primary/85"
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden
      >
        <ellipse cx="60" cy="108" rx="44" ry="12" fill="currentColor" opacity="0.08" />
        <path
          d="M60 28c-14 0-26 11-28 25-1 8 2 16 8 22 3 3 7 5 11 6v8H42c-6 0-10 5-10 11v6h76v-6c0-6-4-11-10-11H69v-8c4-1 8-3 11-6 6-6 9-14 8-22-2-14-14-25-28-25z"
          fill="currentColor"
        />
        <path
          d="M44 52c4-8 12-14 22-15M76 52c-4-8-12-14-22-15"
          stroke="color-mix(in oklab, var(--card) 50%, transparent)"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.45"
        />
      </svg>
    </div>
  )
}
