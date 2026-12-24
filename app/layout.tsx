import type { Metadata } from 'next'
import localFont from 'next/font/local'
import './globals.css'
import { ToastProvider } from '@/components/Toast'
import { AppShell } from '@/components/AppShell'

// Inter variável com ajuste óptico (opsz), servida pelo próprio site
const sans = localFont({ src: './fontes/inter-latin-opsz-normal.woff2', weight: '100 900', variable: '--font-sans', display: 'swap' })

export const metadata: Metadata = {
  title: 'Clinical 360',
  description: 'Agenda, prontuário escrito pela IA, WhatsApp, fila e teleconsulta da clínica em um só lugar.',
  icons: { icon: '/logo-simbolo.svg' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={sans.variable}>
      <body>
        <ToastProvider>
          <AppShell>{children}</AppShell>
        </ToastProvider>
      </body>
    </html>
  )
}
