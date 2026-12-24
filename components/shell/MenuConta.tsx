'use client'
/** Perfil no rodapé do menu: unidades, perfil, plano, tour e sair. Abre para cima. */
import { useEffect, useRef, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { tokens as T } from '@/lib/design-tokens'
import { Avatar } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { Building2, Check, Compass, Coins, Lock, LogOut, UserRound, Settings2 } from '@/components/icones'
import { listarUnidades, trocarDeUnidade, type UnidadeResumo } from '@/lib/unidades-cliente'
import { irDepoisDeSair } from '@/lib/memed/modulo'
import { bloquearTela, sairDaConta } from '@/lib/sessao'
import { comDemo, ehDemo, CLINICA_DEMO } from '@/lib/demo'
import { SaldoCurto } from '@/components/planos/SaldoCreditos'
import { iniciarTour } from './TourGuiado'
import type { Perfil } from './usePerfil'

const item: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 36, padding: '6px 10px', borderRadius: 9, border: 'none', background: 'none', fontFamily: 'inherit', fontSize: 13, fontWeight: 500, color: T.text.primary, textAlign: 'left', cursor: 'pointer' }

export function MenuConta({ perfil, rail, onPersonalizar }: { perfil: Perfil; rail?: boolean; onPersonalizar?: () => void }) {
  const router = useRouter()
  const pathname = usePathname()
  const raiz = useRef<HTMLDivElement>(null)
  const [aberto, setAberto] = useState(false)
  const [clinica, setClinica] = useState<any>(null)
  const [unidades, setUnidades] = useState<{ atual: string | null; unidades: UnidadeResumo[] }>({ atual: null, unidades: [] })
  const { usuario, atendente, adminClinica } = perfil

  useEffect(() => {
    if (ehDemo()) { setClinica(CLINICA_DEMO); return }
    if (!usuario) return
    let salva: any = null
    try { salva = JSON.parse(localStorage.getItem('clinica') || 'null') } catch {}
    if (salva?.nome && adminClinica) setClinica(salva)
    else if (usuario.clinica_id) {
      supabase.from('clinicas').select('id, nome, logo_url, tipo').eq('id', usuario.clinica_id).single().then(({ data }) => {
        setClinica(data || { nome: usuario.clinica_nome || null })
        if (data && adminClinica) { try { localStorage.setItem('clinica', JSON.stringify(data)) } catch {} }
      })
    } else setClinica({ nome: usuario.clinica_nome || null })
    listarUnidades().then(setUnidades).catch(() => {})
  }, [usuario, adminClinica])

  useEffect(() => { setAberto(false) }, [pathname])
  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => { if (!raiz.current?.contains(e.target as Node)) setAberto(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false) }
    document.addEventListener('mousedown', fora); window.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fora); window.removeEventListener('keydown', esc) }
  }, [aberto])

  if (!usuario) return null
  const ir = (href: string) => { setAberto(false); router.push(comDemo(href)) }
  const cargo = adminClinica ? 'Administração' : perfil.enfermagem ? 'Enfermagem' : perfil.apoio ? 'Recepção' : 'Médico'
  const linha = <div style={{ height: 1, background: T.border.muted, margin: '6px 4px' }} />

  return (
    <div ref={raiz} data-tour="conta" style={{ position: 'relative' }}>
      <button type="button" onClick={() => setAberto(a => !a)} aria-expanded={aberto} aria-haspopup="menu" aria-label={`Conta de ${usuario.nome}`} className="c360-nav" style={{
        display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: rail ? '7px 5px' : '7px 8px', borderRadius: 10, border: 'none', background: aberto ? 'rgba(20,30,50,0.042)' : 'none', fontFamily: 'inherit', textAlign: 'left', cursor: 'pointer',
      }}>
        <Avatar nome={usuario.nome} size={28} src={usuario.foto_url} />
        {!rail && (
          <span style={{ minWidth: 0, lineHeight: 1.3 }}>
            <span style={{ display: 'block', fontSize: 13, fontWeight: 500, color: T.text.primary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{usuario.nome}</span>
            <span style={{ display: 'block', fontSize: 12, color: T.text.tertiary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{clinica?.nome && clinica.nome !== usuario.nome ? clinica.nome : cargo}</span>
          </span>
        )}
      </button>
      {aberto && (
        <div role="menu" style={{ position: 'absolute', left: 0, bottom: 'calc(100% + 6px)', width: 252, padding: 6, borderRadius: 14, background: '#fff', border: `1px solid ${T.border.default}`, boxShadow: T.shadow.lg, zIndex: 70 }}>
          <div style={{ padding: '6px 10px 8px', fontSize: 12.5, color: T.text.tertiary, overflow: 'hidden', textOverflow: 'ellipsis' }}>{usuario.email}</div>
          {unidades.unidades.length > 1 && (
            <>
              <div style={{ fontSize: 12, color: T.text.tertiary, padding: '2px 10px' }}>Unidades</div>
              {unidades.unidades.map(u => {
                const atual = u.clinica_id === unidades.atual
                return (
                  <button key={u.clinica_id + u.papel} role="menuitem" type="button" disabled={atual} className="c360-nav" style={{ ...item, cursor: atual ? 'default' : 'pointer' }} onClick={() => { setAberto(false); trocarDeUnidade(u.clinica_id, u.papel).catch(e => notificar(e?.message && !/fetch/i.test(e.message) ? e.message : 'Não foi possível trocar de unidade. Confira a internet e tente de novo.', 'erro')) }}>
                    <Building2 size={18} color={atual ? T.brand.primary : '#5B6472'} />
                    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.apelido || u.nome}</span>
                    {atual && <Check size={15} color={T.brand.primary} aria-label="Unidade atual" />}
                  </button>
                )
              })}
              {linha}
            </>
          )}
          {!atendente && <button role="menuitem" type="button" className="c360-nav" style={item} onClick={() => ir('/perfil')}><UserRound size={18} color="#5B6472" />Meu perfil</button>}
          {!atendente && <button role="menuitem" type="button" className="c360-nav" style={item} onClick={() => ir('/planos')}><Coins size={18} color="#5B6472" /><span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.3 }}>Plano e créditos<SaldoCurto /></span></button>}
          {onPersonalizar && !rail && <button role="menuitem" type="button" className="c360-nav" style={item} onClick={() => { setAberto(false); onPersonalizar() }}><Settings2 size={18} color="#5B6472" />Personalizar menu</button>}
          <button role="menuitem" type="button" className="c360-nav" style={item} onClick={() => { setAberto(false); iniciarTour() }}><Compass size={18} color="#5B6472" />Tour guiado</button>
          {linha}
          {!atendente && usuario.email && !ehDemo() && <button role="menuitem" type="button" className="c360-nav" style={item} onClick={() => irDepoisDeSair(bloquearTela({ nome: usuario.nome, email: usuario.email!, clinica: clinica?.nome || undefined }), router.push)}><Lock size={18} color="#5B6472" />Bloquear tela</button>}
          <button role="menuitem" type="button" className="c360-nav" style={{ ...item, color: T.status.danger }} onClick={() => irDepoisDeSair(sairDaConta(), router.push)}><LogOut size={18} />Sair</button>
        </div>
      )}
    </div>
  )
}
