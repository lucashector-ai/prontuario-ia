'use client'
/** Busca da plataforma (Ctrl K): pacientes por nome, CPF ou telefone, consultas pelo motivo e telas do sistema. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { tokens as T } from '@/lib/design-tokens'
import { Avatar, Icon, useJanela } from '@/components/ui'
import { Search, CalendarClock } from '@/components/icones'
import { abrirFicha } from '@/lib/atendimento/cliente'
import { comDemo, ehDemo } from '@/lib/demo'
import { buscarPacientesDemo } from '@/lib/demo-dados'
import { telasDaBusca } from './menu'
import { usePerfil } from './usePerfil'

const EVENTO = 'c360:buscar'
export const abrirBusca = () => window.dispatchEvent(new Event(EVENTO))
const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

type Resultado = { id: string; titulo: string; tipo: string; esquerda: React.ReactNode; abrir: () => void }

export function BuscaComandos() {
  const [aberta, setAberta] = useState(false)
  const pathname = usePathname()
  useEffect(() => {
    const on = () => setAberta(true)
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setAberta(a => !a) }
    }
    window.addEventListener(EVENTO, on); window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener(EVENTO, on); window.removeEventListener('keydown', onKey) }
  }, [])
  useEffect(() => { setAberta(false) }, [pathname])
  return aberta ? <Janela fechar={() => setAberta(false)} /> : null
}

function Janela({ fechar }: { fechar: () => void }) {
  const router = useRouter()
  const perfil = usePerfil()
  const ref = useJanela(fechar)
  const lista = useRef<HTMLDivElement>(null)
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const [buscando, setBuscando] = useState(false)
  const [achados, setAchados] = useState<{ pacientes: any[]; consultas: any[] }>({ pacientes: [], consultas: [] })
  const { usuario, atendente } = perfil
  const daClinica = perfil.gestor || perfil.apoio

  useEffect(() => {
    const termo = q.trim()
    if (termo.length < 2 || !usuario || atendente) { setAchados({ pacientes: [], consultas: [] }); setBuscando(false); return }
    let vale = true
    setBuscando(true)
    const t = setTimeout(async () => {
      if (ehDemo()) { setAchados({ pacientes: buscarPacientesDemo(termo), consultas: [] }); setBuscando(false); return }
      // Médico vê os dele; clínica e recepção, os da clínica (o RLS já limita à clínica da sessão)
      const dig = termo.replace(/\D/g, '')
      let qp = supabase.from('pacientes').select('id, nome, telefone').limit(6)
      // CPF e telefone podem estar guardados com ou sem ponto, traço e parênteses
      const numero = dig.split('').join('[^0-9]*')
      qp = dig.length >= 3 ? qp.or(`cpf.match."${numero}",telefone.match."${numero}"`) : qp.ilike('nome', `%${termo}%`)
      let qa = supabase.from('agendamentos').select('id, data_hora, motivo, pacientes(nome)').ilike('motivo', `%${termo}%`).order('data_hora', { ascending: false }).limit(4)
      if (!daClinica) { qp = qp.eq('medico_id', usuario.id); qa = qa.eq('medico_id', usuario.id) }
      const [p, a] = await Promise.all([qp, qa])
      if (!vale) return
      setAchados({ pacientes: p.data || [], consultas: a.data || [] }); setBuscando(false)
    }, 220)
    return () => { vale = false; clearTimeout(t) }
  }, [q, usuario, daClinica, atendente])

  const resultados: Resultado[] = useMemo(() => {
    const termo = semAcento(q.trim())
    const telas = telasDaBusca(perfil).filter(t => !termo || semAcento(t.label + ' ' + (t.busca || '')).includes(termo))
    return [
      ...achados.pacientes.map(p => ({ id: 'p' + p.id, titulo: p.nome, tipo: p.telefone || 'Paciente', esquerda: <Avatar nome={p.nome} size={28} />, abrir: () => { fechar(); abrirFicha(p.id) } })),
      ...achados.consultas.map(a => ({
        id: 'a' + a.id, titulo: `${a.motivo || 'Consulta'}${a.pacientes?.nome ? ', ' + a.pacientes.nome : ''}`, tipo: new Date(a.data_hora).toLocaleDateString('pt-BR'),
        esquerda: <Icon icon={CalendarClock} size={18} color="#5B6472" />, abrir: () => { fechar(); router.push('/agenda?ag=' + a.id) },
      })),
      ...(termo ? telas : telas.slice(0, 8)).map(t => ({ id: 't' + t.href, titulo: t.label, tipo: 'Tela', esquerda: <Icon icon={t.icon} size={18} color="#5B6472" />, abrir: () => { fechar(); router.push(comDemo(t.href)) } })),
    ]
  }, [q, achados, perfil, fechar, router])

  useEffect(() => { setSel(0) }, [q])
  useEffect(() => { lista.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [sel])

  return (
    <div onMouseDown={e => { if (e.target === e.currentTarget) fechar() }} style={{
      position: 'fixed', inset: 0, zIndex: 300, display: 'flex', justifyContent: 'center', alignItems: 'flex-start', padding: 'min(120px, 12vh) 16px 0',
      background: 'rgba(238,241,245,0.6)', backdropFilter: 'blur(14px) saturate(160%)', WebkitBackdropFilter: 'blur(14px) saturate(160%)',
    }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Buscar" tabIndex={-1} style={{ outline: 'none', width: '100%', maxWidth: 600, borderRadius: 16, overflow: 'hidden', background: 'rgba(255,255,255,0.94)', boxShadow: '0 0 0 1px rgba(0,0,0,0.06), 0 30px 80px rgba(0,0,0,0.22)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 20px', height: 60, borderBottom: `1px solid ${T.border.default}` }}>
          <Search size={20} color={T.text.tertiary} />
          <input
            autoFocus value={q} onChange={e => setQ(e.target.value)} className="c360-campo-interno"
            role="combobox" aria-expanded aria-controls="c360-busca" aria-activedescendant={resultados[sel] ? 'busca-' + resultados[sel].id : undefined}
            aria-label="Buscar paciente ou tela" placeholder={atendente ? 'Buscar tela' : 'Buscar paciente, CPF, telefone ou tela'}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(s + 1, resultados.length - 1)) }
              if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(s - 1, 0)) }
              if (e.key === 'Enter') { e.preventDefault(); resultados[sel]?.abrir() }
            }}
            style={{ flex: 1, minWidth: 0, fontSize: 18, letterSpacing: '-0.02em', color: T.text.primary, border: 'none', outline: 'none', background: 'none' }}
          />
          <button type="button" onClick={fechar} style={{ height: 24, padding: '0 8px', border: 0, borderRadius: 6, background: 'rgba(20,30,50,0.042)', color: T.text.secondary, fontSize: 12, fontFamily: 'inherit', cursor: 'pointer' }}>Esc</button>
        </div>
        <div ref={lista} id="c360-busca" role="listbox" aria-label="Resultados" style={{ padding: 8, maxHeight: 'min(420px, 60vh)', overflowY: 'auto' }}>
          {resultados.map((r, i) => (
            <div key={r.id} id={'busca-' + r.id} role="option" aria-selected={i === sel} onMouseMove={() => setSel(i)} onClick={r.abrir} style={{
              display: 'flex', alignItems: 'center', gap: 12, height: 42, padding: '0 12px', borderRadius: 10, cursor: 'pointer', background: i === sel ? T.brand.primarySubtle : 'transparent',
            }}>
              <span style={{ width: 28, display: 'grid', placeItems: 'center', flexShrink: 0 }}>{r.esquerda}</span>
              <span style={{ flex: 1, minWidth: 0, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.titulo}</span>
              <span style={{ color: T.text.tertiary, fontSize: 12.5, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{r.tipo}</span>
            </div>
          ))}
          {!resultados.length && <p role="status" style={{ margin: 0, padding: 16, color: T.text.secondary }}>{buscando ? 'Buscando…' : 'Nada encontrado. Tente o nome do paciente ou da tela.'}</p>}
        </div>
      </div>
    </div>
  )
}
