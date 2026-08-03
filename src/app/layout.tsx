import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Divisor de Gastos',
  description: 'Divida os custos da viagem e descubra quem deve para quem.',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Sem maximumScale/userScalable: bloquear o zoom quebra a acessibilidade.
  themeColor: '#1d63f0',
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  )
}
