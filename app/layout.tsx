import { ClerkProvider } from '@clerk/nextjs'
import type { Metadata } from 'next'
import { Lora, Syne } from 'next/font/google'
import { Toaster } from 'sonner'
import './globals.css'

const syne = Syne({
  subsets: ['latin'],
  variable: '--font-syne',
  weight: ['400', '600', '700', '800'],
})

const lora = Lora({
  subsets: ['latin'],
  variable: '--font-lora',
  weight: ['400', '500', '600', '700'],
})

export const metadata: Metadata = {
  title: 'CharGen',
  description: 'AI Character Generator',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: '#3e2f20',
          colorBackground: '#ebe3d6',
          colorText: '#2a2118',
          colorTextSecondary: '#5c4634',
          colorInputBackground: '#faf6f0',
          colorInputText: '#2a2118',
        },
      }}
    >
      <html lang="en" className={`${syne.variable} ${lora.variable}`}>
        <body className="font-sans antialiased">
          {children}
          <Toaster richColors />
        </body>
      </html>
    </ClerkProvider>
  )
}
