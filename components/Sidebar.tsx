'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronDown, Eye, EyeOff, Lock, PanelLeftClose, PanelLeftOpen, Search } from '@/components/icones'
import { tokens as T } from '@/lib/design-tokens'
import { Icon } from '@/components/ui'
import { Marca } from '@/components/Marca'
import { usePlano } from '@/lib/usePlano'
import { recursoDaRota, recursoLiberado } from '@/lib/planos'
import { useChatNaoLidas } from '@/components/shell/useChatNaoLidas'
import { comDemo } from '@/lib/demo'
import { gruposDoMenu, itensDeConfiguracao, itemAtivo, ehConfiguracao, ICONE_CONFIG, type ItemMenu } from './shell/menu'
import { usePerfil } from './shell/usePerfil'
import { abrirBusca } from './shell/BuscaComandos'
import { MenuConta } from './shell/MenuConta'

const linhaItem = (ativo: boolean, rail: boolean): React.CSSProperties => ({
  display: 'flex', alignItems: 'center', gap: 10, height: 32, flexShrink: 0, padding: rail ? '0 9px' : '0 10px', borderRadius: 9, border: 'none', width: '100%', boxSizing: 'border-box',
  fontSize: 13, fontWeight: 500, fontFamily: 'inherit', textAlign: 'left', textDecoration: 'none', cursor: 'pointer', color: ativo ? T.text.primary : '#45454B',
  background: ativo ? '#fff' : 'transparent', boxShadow: ativo ? T.shadow.sm : 'none',
})

/**
 * Menu lateral (232px): logo, busca, grupos por perfil, Configurações e a conta no rodapé.
 * Recolhido (`rail`) fica com 60px, só ícones. Abaixo de 760px o AppShell usa a BottomNav.
 */
export function Sidebar({ rail = false, onAlternar }: { rail?: boolean; onAlternar?: () => void }) {
  const pathname = usePathname()
  const perfil = usePerfil()
  const plano = usePlano()
  const chatNaoLidas = useChatNaoLidas()
  const bloqueado = (href: string) => { const r = recursoDaRota(href); return !!r && plano !== undefined && !recursoLiberado(plano, r) }

  const grupos = perfil.pronto ? gruposDoMenu(perfil) : []
  const hrefs = grupos.flatMap(g => g.items.map(i => i.href))
  const config = perfil.pronto ? itensDeConfiguracao(perfil) : []

  // Preferências do menu, por computador: seções recolhidas e itens escondidos
  const [fechadas, setFechadas] = useState<string[]>([])
  const [ocultos, setOcultos] = useState<string[]>([])
  const [editando, setEditando] = useState(false)
  const [mac, setMac] = useState(false)
  useEffect(() => { if (rail) setEditando(false) }, [rail])
  // O tour guiado abre a seção que está explicando, mesmo se a pessoa a deixou recolhida
  const [secaoDoTour, setSecaoDoTour] = useState<string | null>(null)
  useEffect(() => {
    try {
      setFechadas(JSON.parse(localStorage.getItem('c360-menu-fechadas') || '[]'))
      setOcultos(JSON.parse(localStorage.getItem('c360-menu-ocultos') || '[]'))
    } catch {}
    setMac(/Mac|iPhone|iPad/.test(navigator.platform))
    const on = (e: Event) => setSecaoDoTour((e as CustomEvent<string | null>).detail)
    window.addEventListener('c360:tour-secao', on)
    return () => window.removeEventListener('c360:tour-secao', on)
  }, [])
  const salvar = (chave: string, v: string[]) => { try { localStorage.setItem(chave, JSON.stringify(v)) } catch {} }
  const alterna = (l: string[], x: string) => l.includes(x) ? l.filter(y => y !== x) : [...l, x]
  const alternarSecao = (id: string) => setFechadas(l => { const n = alterna(l, id); salvar('c360-menu-fechadas', n); return n })
  const alternarItem = (href: string) => setOcultos(l => { const n = alterna(l, href); salvar('c360-menu-ocultos', n); return n })
  const restaurar = () => { setOcultos([]); setFechadas([]); salvar('c360-menu-ocultos', []); salvar('c360-menu-fechadas', []) }

  const linha = (item: ItemMenu) => {
    const ativo = itemAtivo(item.href, pathname, hrefs)
    const contador = item.href === '/chat' ? chatNaoLidas : 0
    const miolo = (
      <>
        <span className="c360-nav-icone" style={{ position: 'relative', display: 'flex', flexShrink: 0, color: ativo ? T.brand.primary : '#5B6472' }}>
          <Icon icon={item.icon} size={19} active={ativo} />
          {rail && contador > 0 && <span style={{ position: 'absolute', top: -2, right: -3, width: 8, height: 8, borderRadius: '50%', background: T.brand.primary }} />}
        </span>
        {!rail && <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</span>}
      </>
    )
    if (editando) {
      const oculto = ocultos.includes(item.href)
      return (
        <button key={item.href} type="button" className="c360-nav" aria-pressed={!oculto} onClick={() => alternarItem(item.href)} style={{ ...linhaItem(false, false), opacity: oculto ? 0.5 : 1 }}>
          {miolo}{oculto ? <EyeOff size={16} color={T.text.tertiary} /> : <Eye size={16} color={T.brand.primary} />}
        </button>
      )
    }
    return (
      <Link key={item.href} href={comDemo(item.href)} className="c360-nav" title={rail ? item.label : undefined} aria-label={rail ? item.label : undefined} aria-current={ativo ? 'page' : undefined} style={linhaItem(ativo, rail)}>
        {miolo}
        {!rail && contador > 0 && <span aria-label={`${contador} não lidas`} style={{ fontSize: 11.5, fontWeight: 400, color: T.text.secondary, padding: '0 6px', fontVariantNumeric: 'tabular-nums' }}>{contador > 99 ? '99+' : contador}</span>}
        {!rail && bloqueado(item.href) && <Lock size={14} color={T.text.tertiary} aria-label="Disponível nos planos pagos" />}
      </Link>
    )
  }

  const configAtiva = ehConfiguracao(pathname)
  return (
    <aside className="c360-lateral" style={{ width: rail ? 60 : 232, flexShrink: 0, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', height: '100%', padding: rail ? '8px 11px 14px' : '8px 12px 14px', transition: 'width .3s cubic-bezier(.2,.8,.2,1)' }}>
      <div style={{ height: 52, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingLeft: rail ? 4 : 8 }}>
        {!rail && <Link href={!perfil.pronto ? '/dashboard' : comDemo(perfil.atendente ? '/chat' : '/dashboard')} aria-label="Clinical 360, ir para o início" style={{ display: 'flex' }}><Marca altura={24} /></Link>}
        {onAlternar && (
          <button type="button" onClick={onAlternar} title={rail ? 'Abrir menu' : 'Recolher menu'} aria-label={rail ? 'Abrir menu' : 'Recolher menu'} className="c360-nav" style={{ width: 30, height: 30, borderRadius: 9, border: 'none', background: 'none', color: '#5B6472', display: 'grid', placeItems: 'center', cursor: 'pointer' }}>
            {rail ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
        )}
      </div>

      <button type="button" data-tour="busca" onClick={abrirBusca} aria-label="Buscar" title={rail ? 'Buscar' : undefined} className="c360-busca" style={{
        display: 'flex', alignItems: 'center', gap: 8, height: 34, flexShrink: 0, padding: rail ? '0 11px' : '0 10px', marginBottom: 12, borderRadius: 10, border: 'none', background: 'rgba(20,30,50,0.035)', color: T.text.tertiary, fontFamily: 'inherit', fontSize: 13, cursor: 'pointer',
      }}>
        <Search size={16} />{!rail && <>Buscar<span style={{ marginLeft: 'auto', fontSize: 11.5 }}>{mac ? '⌘ K' : 'Ctrl K'}</span></>}
      </button>

      <nav aria-label="Menu" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', scrollbarWidth: 'none', display: 'flex', flexDirection: 'column', margin: '0 -2px', padding: '2px 2px 8px' }}>
        {grupos.map((g, i) => {
          const visiveis = editando ? g.items : g.items.filter(it => !ocultos.includes(it.href) || itemAtivo(it.href, pathname, hrefs))
          if (!visiveis.length) return null
          const temAtivo = g.items.some(it => itemAtivo(it.href, pathname, hrefs))
          const aberta = rail || editando || temAtivo || !g.label || secaoDoTour === g.id || !fechadas.includes(g.id)
          return (
            <div key={g.id} data-tour={`menu-${g.id}`} style={{ display: 'flex', flexDirection: 'column', gap: 1, marginTop: i ? 14 : 0 }}>
              {g.label && !rail && (
                <button type="button" className="c360-secao" onClick={() => alternarSecao(g.id)} disabled={temAtivo || editando} aria-expanded={aberta} style={{
                  display: 'flex', alignItems: 'center', gap: 4, height: 22, padding: '0 10px 4px', border: 'none', background: 'none', fontFamily: 'inherit', fontSize: 12, color: T.text.tertiary, textAlign: 'left', cursor: temAtivo ? 'default' : 'pointer',
                }}>{g.label}{!temAtivo && !editando && <ChevronDown size={13} style={{ transform: aberta ? 'none' : 'rotate(-90deg)', transition: 'transform .2s, opacity .2s', opacity: aberta ? undefined : 1 }} />}</button>
              )}
              {aberta && visiveis.map(linha)}
            </div>
          )
        })}
        {editando && (
          <div style={{ padding: '12px 10px', fontSize: 12.5, color: T.text.secondary }}>
            Toque num item para mostrar ou esconder.
            <div style={{ display: 'flex', gap: 14, paddingTop: 8 }}>
              <button type="button" onClick={() => setEditando(false)} style={linkMenu}>Pronto</button>
              {(ocultos.length > 0 || fechadas.length > 0) && <button type="button" onClick={restaurar} style={linkMenu}>Restaurar padrão</button>}
            </div>
          </div>
        )}
      </nav>

      <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 8 }}>
        {config.length > 0 && (
          <Link data-tour="menu-config" href={comDemo(config[0].href)} className="c360-nav" title={rail ? 'Configurações' : undefined} aria-label={rail ? 'Configurações' : undefined} aria-current={configAtiva ? 'page' : undefined} style={linhaItem(configAtiva, rail)}>
            <span className="c360-nav-icone" style={{ display: 'flex', color: configAtiva ? T.brand.primary : '#5B6472' }}><Icon icon={ICONE_CONFIG} size={19} active={configAtiva} /></span>
            {!rail && 'Configurações'}
          </Link>
        )}
        <MenuConta perfil={perfil} rail={rail} onPersonalizar={perfil.atendente ? undefined : () => setEditando(true)} />
      </div>
    </aside>
  )
}
const linkMenu: React.CSSProperties = { border: 'none', background: 'none', padding: 0, fontFamily: 'inherit', fontSize: 13, fontWeight: 500, color: T.brand.primaryDark, cursor: 'pointer' }
