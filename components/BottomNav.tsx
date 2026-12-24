'use client'

import { useState, useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import type { LucideIcon } from '@/components/icones'
import { Menu, LogOut, X } from '@/components/icones'
import { tokens } from '@/lib/design-tokens'
import { Icon } from '@/components/ui'
import { irDepoisDeSair } from '@/lib/memed/modulo'
import { sairDaConta } from '@/lib/sessao'
import { comDemo } from '@/lib/demo'
import { atalhosDoCelular, telasDaBusca, itemAtivo } from './shell/menu'
import { usePerfil } from './shell/usePerfil'
const T = tokens

/** Barra do celular (< 760px): quatro atalhos por perfil e "Mais", com o resto do menu. */
export function BottomNav() {
  const router = useRouter()
  const pathname = usePathname()
  const perfil = usePerfil()
  const [maisAberto, setMaisAberto] = useState(false)
  useEffect(() => { setMaisAberto(false) }, [pathname])

  const principais = perfil.pronto ? atalhosDoCelular(perfil) : []
  const resto = perfil.pronto ? telasDaBusca(perfil).filter(i => !principais.some(p => p.href === i.href) && !['/historico', '/atendimento/recepcao', '/notificacoes', '/lgpd'].includes(i.href)) : []
  const ativo = (href: string) => itemAtivo(href, pathname, principais.map(p => p.href))
  const maisAtivo = resto.some(i => ativo(i.href))

  const navegar = (href: string) => {
    setMaisAberto(false)
    router.push(comDemo(href))
  }

  const sair = () => irDepoisDeSair(sairDaConta(), router.push)

  const botao = (label: string, icon: LucideIcon, on: boolean, onClick: () => void) => (
    <button key={label} onClick={onClick} style={{
      flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, padding: '7px 0', borderRadius: 10,
      border: 'none', cursor: 'pointer', fontSize: 11, fontWeight: 500, fontFamily: 'inherit', whiteSpace: 'nowrap',
      color: on ? T.brand.primary : T.text.secondary, background: on ? T.brand.primarySubtle : 'transparent',
    }}>
      <Icon icon={icon} size={20} active={on} />
      {label}
    </button>
  )

  return (
    <>
      <nav data-tour="nav-celular" style={{
        position: 'fixed', left: 12, right: 12, bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))', zIndex: 30,
        display: 'flex', justifyContent: 'space-around', padding: 6, borderRadius: 16, background: '#fff',
        border: `1px solid ${T.border.default}`, boxShadow: T.shadow.lg,
      }}>
        {principais.map(i => botao(i.label, i.icon, ativo(i.href), () => navegar(i.href)))}
        {botao('Mais', Menu, maisAberto || maisAtivo, () => setMaisAberto(true))}
      </nav>

      {maisAberto && (
        <div onClick={() => setMaisAberto(false)} style={{ position: 'fixed', inset: 0, background: T.bg.overlay, zIndex: 60 }}>
          <div onClick={e => e.stopPropagation()} style={{
            position: 'fixed', left: 12, right: 12, bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))', zIndex: 61,
            background: '#fff', borderRadius: 20, boxShadow: T.shadow.modal, padding: 8, maxHeight: '75vh', overflowY: 'auto',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', padding: '8px 10px 6px' }}>
              <span style={{ flex: 1, fontSize: 15, fontWeight: 600 }}>Mais</span>
              <button onClick={() => setMaisAberto(false)} aria-label="Fechar" style={{ width: 32, height: 32, borderRadius: 10, border: 'none', background: 'transparent', display: 'grid', placeItems: 'center', color: T.text.secondary }}>
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, padding: 4 }}>
              {resto.map(i => {
                const on = ativo(i.href)
                return (
                  <button key={i.href} onClick={() => navegar(i.href)} style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '12px 4px', borderRadius: 12,
                    border: `1px solid ${on ? T.brand.primaryAccentSoft : T.border.default}`, background: on ? T.brand.primarySoftBg : '#fff',
                    color: on ? T.brand.primary : T.text.strong, fontSize: 12, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer',
                  }}>
                    <Icon icon={i.icon} size={20} active={on} />
                    {i.label}
                  </button>
                )
              })}
            </div>
            <button onClick={sair} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, width: 'calc(100% - 8px)', margin: '6px 4px 4px',
              height: 40, borderRadius: 10, border: `1px solid ${T.border.default}`, background: '#fff', color: T.status.danger,
              fontSize: 13, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer',
            }}>
              <LogOut size={16} strokeWidth={1.6} />Sair
            </button>
          </div>
        </div>
      )}
    </>
  )
}
