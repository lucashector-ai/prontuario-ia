'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { tokens as T } from '@/lib/design-tokens'
import { Icon } from '@/components/ui'
import { comDemo } from '@/lib/demo'
import { itensDeConfiguracao, itemAtivo } from './menu'
import { usePerfil } from './usePerfil'

/** Configurações: seções à esquerda e a página à direita. No celular as seções viram uma faixa que rola. */
export function CascaConfiguracoes({ children, empilhar }: { children: React.ReactNode; empilhar: boolean }) {
  const pathname = usePathname()
  const itens = itensDeConfiguracao(usePerfil())
  return (
    <div style={{ display: 'flex', flexDirection: empilhar ? 'column' : 'row', alignItems: 'stretch', minHeight: '100%' }}>
      <nav aria-label="Configurações" style={{ flexShrink: 0, padding: empilhar ? '16px 16px 0' : '20px 0 20px 24px', overflowX: empilhar ? 'auto' : undefined, scrollbarWidth: 'none' }}>
        <div style={{ display: 'flex', flexDirection: empilhar ? 'row' : 'column', gap: 2, padding: empilhar ? 4 : 8, width: empilhar ? 'max-content' : 232, boxSizing: 'border-box', background: '#fff', border: `1px solid ${T.border.default}`, borderRadius: 16, position: empilhar ? undefined : 'sticky', top: 20 }}>
          {itens.map(i => {
            const on = itemAtivo(i.href, pathname)
            return (
              <Link key={i.href} href={comDemo(i.href)} aria-current={on ? 'page' : undefined} className="c360-nav" style={{ display: 'flex', alignItems: 'center', gap: 12, height: 42, padding: '0 12px', borderRadius: 10, fontWeight: 500, color: T.text.primary, whiteSpace: 'nowrap', textDecoration: 'none', background: on ? T.brand.primarySubtle : undefined }}>
                <span className="c360-nav-icone" style={{ display: 'flex', color: on ? T.brand.primary : '#5B6472' }}><Icon icon={i.icon} size={19} active={on} /></span>{i.label}
              </Link>
            )
          })}
        </div>
      </nav>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  )
}
