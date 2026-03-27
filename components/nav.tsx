import { UserButton } from '@clerk/nextjs'
import Link from 'next/link'

export function Nav() {
  return (
    <nav className="border-b border-neutral-800 bg-neutral-950 px-6 py-3 flex items-center justify-between">
      <Link href="/projects" className="text-white font-semibold tracking-tight">
        CharGen
      </Link>
      <UserButton />
    </nav>
  )
}
