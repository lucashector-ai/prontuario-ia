'use client'
import { Fragment, Suspense } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { tokens as T } from '@/lib/design-tokens'
import { Icon } from '@/components/ui'
import { comDemo } from '@/lib/demo'
import { ABAS_CLINICA, abaDaClinica } from '@/components/minha-clinica/abas'
import { itensDeConfiguracao, itemAtivo } from './menu'
import { usePerfil } from './usePerfil'

/** Na faixa que rola, traz o item aberto para a vista. */
function mostrar(el: HTMLAnchorElement | null) {
  const faixa = el?.closest<HTMLElement>('[data-faixa]')
  if (!el || !faixa) return
  const a = el.getBoundingClientRect(), f = faixa.getBoundingClientRect()
  if (a.right > f.right || a.left < f.left) faixa.scrollLeft += a.left - f.left - (f.width - a.width) / 2
}

/** Partes de "Clínica" (/minha-clinica?aba=...), abaixo do item no computador e numa segunda faixa no celular. */
function PartesDaClinica({ empilhar }: { empilhar: boolean }) {
  const atual = abaDaClinica(useSearchParams().get('aba'))
  return (
    <div role="group" aria-label="Partes de Clínica" style={{ display: 'flex', flexDirection: empilhar ? 'row' : 'column', gap: empilhar ? 4 : 1, padding: empilhar ? '10px 0 0' : '2px 0 8px 31px' }}>
      {ABAS_CLINICA.map(a => {
        const on = a.id === atual
        return (
          <Link key={a.id} ref={on && empilhar ? mostrar : undefined} href={comDemo(a.id === 'visao' ? '/minha-clinica' : `/minha-clinica?aba=${a.id}`)} aria-current={on ? 'true' : undefined} className="c360-nav" style={{
            display: 'flex', alignItems: 'center', height: empilhar ? 40 : 34, padding: '0 12px', borderRadius: 10, fontSize: 13, whiteSpace: 'nowrap', textDecoration: 'none',
            fontWeight: on ? 500 : 400, color: on ? T.brand.primaryDark : T.text.secondary, background: on && empilhar ? T.brand.primarySubtle : undefined,
          }}>{a.label}</Link>
        )
      })}
    </div>
  )
}

/** Configurações: seções à esquerda e a página à direita. No celular as seções viram uma faixa que rola. */
export function CascaConfiguracoes({ children, empilhar }: { children: React.ReactNode; empilhar: boolean }) {
  const pathname = usePathname()
  const itens = itensDeConfiguracao(usePerfil())
  const naClinica = pathname === '/minha-clinica'
  const partes = naClinica && <Suspense fallback={null}><PartesDaClinica empilhar={empilhar} /></Suspense>
  return (
    <div style={{ display: 'flex', flexDirection: empilhar ? 'column' : 'row', alignItems: 'stretch', minHeight: '100%' }}>
      <nav aria-label="Configurações" style={{ flexShrink: 0, padding: empilhar ? '16px 16px 0' : '20px 0 20px 24px', minWidth: 0 }}>
        <div data-faixa style={{ overflowX: empilhar ? 'auto' : undefined, scrollbarWidth: 'none', position: empilhar ? undefined : 'sticky', top: 20 }}>
          <div style={{ display: 'flex', flexDirection: empilhar ? 'row' : 'column', gap: 2, padding: empilhar ? 4 : 8, width: empilhar ? 'max-content' : 232, boxSizing: 'border-box', background: '#fff', border: `1px solid ${T.border.default}`, borderRadius: 16 }}>
            {itens.map(i => {
              const on = itemAtivo(i.href, pathname)
              return (
                <Fragment key={i.href}>
                  <Link ref={on && empilhar ? mostrar : undefined} href={comDemo(i.href)} aria-current={on ? 'page' : undefined} className="c360-nav" style={{ display: 'flex', alignItems: 'center', gap: 12, height: 42, padding: '0 12px', borderRadius: 10, fontWeight: 500, color: T.text.primary, whiteSpace: 'nowrap', textDecoration: 'none', background: on ? T.brand.primarySubtle : undefined }}>
                    <span className="c360-nav-icone" style={{ display: 'flex', color: on ? T.brand.primary : '#5B6472' }}><Icon icon={i.icon} size={19} active={on} /></span>{i.label}
                  </Link>
                  {!empilhar && i.href === '/minha-clinica' && partes}
                </Fragment>
              )
            })}
          </div>
        </div>
        {empilhar && naClinica && <div data-faixa style={{ overflowX: 'auto', scrollbarWidth: 'none' }}>{partes}</div>}
      </nav>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  )
}
