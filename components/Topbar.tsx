'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { Bell, Search, Sparkles } from '@/components/icones'
import { tokens } from '@/lib/design-tokens'
import { IconButton } from '@/components/ui'
import { useHeaderInfo, useRegistrarAcoes, tituloDaRota } from '@/components/shell/header-context'
import { ItemNotificacao, EsqueletoNotificacao } from '@/components/notificacoes/ItemNotificacao'
import { listarNotificacoes, marcarNotificacao, marcarTodasLidas, destinoDaNotificacao, avisarMudanca, EVENTO_NOTIFICACOES, type Notificacao, type FiltroNotificacoes } from '@/lib/notificacoes'
import { comDemo, ehDemo } from '@/lib/demo'
import { usePerfil } from './shell/usePerfil'
import { ehConfiguracao } from './shell/menu'
import { abrirBusca } from './shell/BuscaComandos'

const T = tokens
const popover: React.CSSProperties = { position: 'absolute', top: 'calc(100% + 8px)', background: '#fff', border: `1px solid ${T.border.default}`, borderRadius: 14, boxShadow: T.shadow.lg, zIndex: 60 }
const linkNotif: React.CSSProperties = { border: 'none', background: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500, color: T.brand.primaryDark, fontFamily: 'inherit', padding: 0 }

/** Cabeçalho do painel (60px): título e contexto à esquerda, ações da página e avisos à direita. */
export function Topbar({ compacto = false }: { compacto?: boolean }) {
  const router = useRouter()
  const pathname = usePathname()
  const headerPagina = useHeaderInfo()
  const registrarAcoes = useRegistrarAcoes()
  const info = headerPagina || tituloDaRota(pathname)
  const config = ehConfiguracao(pathname)
  const titulo = config ? 'Configurações' : info.titulo
  const descricao = config ? info.titulo : info.descricao

  const { usuario, atendente, adminClinica, apoio, pronto } = usePerfil()
  const [aberto, setAberto] = useState(false)
  const [notifs, setNotifs] = useState<Notificacao[]>([])
  const [naoLidas, setNaoLidas] = useState(0)
  const [filtroNotif, setFiltroNotif] = useState<FiltroNotificacoes>('todas')
  const [notifCarregando, setNotifCarregando] = useState(true)
  const filtroRef = useRef<FiltroNotificacoes>('todas')
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!pronto) return
    if (ehDemo()) { recarregarNotifs(); return } // exemplos; nada vai ao banco
    if (!usuario) return
    const carregar = async () => { await sincronizar(usuario.clinica_id, adminClinica ? undefined : usuario.id); await recarregarNotifs() }
    carregar()
    const t = setInterval(carregar, 60000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pronto, usuario, adminClinica])

  // Gera notificações novas a partir da agenda (idempotente) e recarrega o sino
  const sincronizar = async (clinicaId: string | undefined, medicoId?: string) => {
    if (!clinicaId) return
    try {
      await fetch('/api/notificacoes/sincronizar', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clinica_id: clinicaId, ...(medicoId ? { medico_id_logado: medicoId } : {}) }),
      })
    } catch {}
  }

  const recarregarNotifs = async (filtro = filtroRef.current) => {
    try {
      const pg = await listarNotificacoes({ filtro, limite: 8 })
      if (filtro !== filtroRef.current) return   // trocou de aba no meio
      setNotifs(pg.itens); setNaoLidas(pg.naoLidas)
    } catch {} finally { setNotifCarregando(false) }
  }

  // A central (/notificacoes) avisa quando muda algo; o sino acompanha
  useEffect(() => {
    const f = () => { recarregarNotifs() }
    window.addEventListener(EVENTO_NOTIFICACOES, f)
    return () => window.removeEventListener(EVENTO_NOTIFICACOES, f)
  }, [])

  const trocarFiltroNotif = (f: FiltroNotificacoes) => {
    filtroRef.current = f; setFiltroNotif(f); setNotifCarregando(true); recarregarNotifs(f)
  }

  // Marcar como lida só tira o destaque — a notificação continua na lista
  const alternarLida = async (n: Notificacao, lida = !n.lida) => {
    setNotifs(prev => filtroRef.current === 'nao_lidas' && lida ? prev.filter(x => x.id !== n.id) : prev.map(x => x.id === n.id ? { ...x, lida } : x))
    setNaoLidas(c => Math.max(0, c + (lida ? -1 : 1)))
    await marcarNotificacao(n.id, lida)
    avisarMudanca()
  }

  const abrirNotif = (n: Notificacao) => {
    if (!n.lida) alternarLida(n, true)
    setAberto(false)
    router.push(comDemo(destinoDaNotificacao(n)))
  }

  const lerTodas = async () => {
    setNotifs(prev => filtroRef.current === 'nao_lidas' ? [] : prev.map(x => ({ ...x, lida: true })))
    setNaoLidas(0)
    await marcarTodasLidas()
    avisarMudanca()
  }

  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => { if (!rootRef.current?.contains(e.target as Node)) setAberto(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false) }
    document.addEventListener('mousedown', fora); window.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fora); window.removeEventListener('keydown', esc) }
  }, [aberto])
  useEffect(() => { setAberto(false) }, [pathname])

  const ir = (href: string) => { setAberto(false); router.push(comDemo(href)) }

  return (
    <header style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: compacto ? '8px 12px' : 16, flexWrap: compacto ? 'wrap' : 'nowrap', flexShrink: 0, boxSizing: 'border-box',
      minHeight: 60, padding: compacto ? '10px 12px 10px 16px' : '0 20px 0 24px', borderBottom: `1px solid ${T.border.default}`, position: 'relative', zIndex: 45,
    }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, minWidth: 0, flex: '1 1 auto' }}>
        <h1 style={{ margin: 0, fontSize: 17, fontWeight: 600, letterSpacing: '-0.022em', color: T.text.primary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{titulo}</h1>
        {descricao && !compacto && <span style={{ color: T.text.tertiary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{descricao}</span>}
      </div>
      {usuario && (
        <div ref={rootRef} style={{ display: 'flex', gap: 2, position: 'relative', flexShrink: 0, order: compacto ? 1 : 0 }}>
          {compacto && <IconButton icon={Search} size={40} title="Buscar" onClick={abrirBusca} />}
          {!atendente && !apoio && !compacto && <IconButton icon={Sparkles} title="Assistente de IA" onClick={() => ir('/assistente-ia')} />}
          <span data-tour="notificacoes" style={{ display: 'inline-flex' }}>
            <IconButton icon={Bell} size={compacto ? 40 : 34} title="Notificações" aria-label={naoLidas ? `Notificações, ${naoLidas} não lidas` : 'Notificações'} aria-expanded={aberto} active={aberto}
              badge={naoLidas > 0 ? (naoLidas > 9 ? '9+' : naoLidas) : undefined}
              onClick={() => { if (!aberto) recarregarNotifs(); setAberto(!aberto) }} />
          </span>
          {aberto && (
            <div style={{ ...popover, right: 0, width: 'min(380px, calc(100vw - 24px))', padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px 8px' }}>
                <span style={{ fontSize: 16, fontWeight: 600, letterSpacing: '-.01em' }}>Notificações</span>
                <button onClick={() => ir('/notificacoes')} style={linkNotif}>Ver tudo</button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 16px 8px' }}>
                {(['todas', 'nao_lidas'] as const).map(f => (
                  <button key={f} onClick={() => trocarFiltroNotif(f)} style={{
                    height: 30, padding: '0 12px', borderRadius: 999, border: 'none', cursor: 'pointer', fontFamily: 'inherit',
                    fontSize: 13, fontWeight: 600, background: filtroNotif === f ? T.brand.primaryLight : 'transparent',
                    color: filtroNotif === f ? T.brand.primary : T.text.secondary,
                  }}>{f === 'todas' ? 'Tudo' : `Não lidas${naoLidas ? ` (${naoLidas > 99 ? '99+' : naoLidas})` : ''}`}</button>
                ))}
                <span style={{ flex: 1 }} />
                {naoLidas > 0 && <button onClick={lerTodas} style={{ ...linkNotif, fontSize: 12.5 }}>Marcar todas como lidas</button>}
              </div>
              <div style={{ maxHeight: 420, overflowY: 'auto', padding: '0 6px 6px' }}>
                {notifCarregando && notifs.length === 0 ? (
                  <><EsqueletoNotificacao compacto /><EsqueletoNotificacao compacto /><EsqueletoNotificacao compacto /></>
                ) : notifs.length === 0 ? (
                  <div style={{ padding: '30px 16px', textAlign: 'center', fontSize: 13, color: T.text.quaternary }}>
                    {filtroNotif === 'nao_lidas' ? 'Você leu tudo.' : 'Nenhuma notificação ainda'}
                  </div>
                ) : notifs.map(n => (
                  <ItemNotificacao key={n.id} n={n} compacto onAbrir={abrirNotif} onAlternarLida={x => alternarLida(x)} />
                ))}
              </div>
              <button onClick={() => ir('/notificacoes')} style={{ ...linkNotif, borderTop: `1px solid ${T.border.muted}`, padding: '11px 16px', width: '100%', textAlign: 'center' }}>
                Ver todas as notificações
              </button>
            </div>
          )}
        </div>
      )}
      {/* Botões da página (PageHeader em components/ui) */}
      <div ref={registrarAcoes} className="c360-acoes" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', order: compacto ? 2 : 0 }} />
    </header>
  )
}
