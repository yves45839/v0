import type { Metadata } from 'next'
import { Analytics } from '@vercel/analytics/next'
import { ThemeProvider } from '@/components/theme-provider'
import { AuthGuard } from '@/components/auth/auth-guard'
import { Toaster } from '@/components/ui/sonner'
import { LanguageProvider } from '@/lib/i18n/context'
import { DEFAULT_LOCALE, LOCALE_TAGS } from '@/lib/i18n/config'
import './globals.css'

export const metadata: Metadata = {
  title: 'LR Time - Supervision Presence et Controle d\'acces',
  description: 'Plateforme operationnelle de supervision presence, acces et securite Hikvision',
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang={LOCALE_TAGS[DEFAULT_LOCALE]}
      className="dark"
      style={{ colorScheme: 'dark' }}
      suppressHydrationWarning
    >
      <body
        className="overflow-x-hidden font-sans antialiased bg-background text-foreground"
        suppressHydrationWarning
      >
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
          <LanguageProvider>
            <AuthGuard>{children}</AuthGuard>
            <Toaster richColors closeButton position="bottom-right" />
          </LanguageProvider>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  )
}
