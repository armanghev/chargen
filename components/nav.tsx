import { UserButton } from '@clerk/nextjs'
import Link from 'next/link'

export function Nav() {
  return (
    <nav className="border-b border-border bg-[color-mix(in_oklab,var(--card)_88%,transparent)] backdrop-blur-sm px-6 py-3 flex items-center justify-between">
      <div className="flex items-center gap-6">
        <Link href="/dashboard" className="text-foreground font-bold tracking-tight">
          CharGen
        </Link>
        <Link
          href="/settings/api-keys"
          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          API keys
        </Link>
      </div>
      <UserButton />
    </nav>
  )
}
