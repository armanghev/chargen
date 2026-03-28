import { Nav } from '@/components/nav'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-transparent text-foreground">
      <Nav />
      <main className="w-full max-w-[1600px] mx-auto px-6 py-8">{children}</main>
    </div>
  )
}
