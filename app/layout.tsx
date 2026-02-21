import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'AI Landing Generator',
  description:
    'Generate high-converting landing content with tone/template controls, multilingual variants, and export options.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  )
}
