'use client'
/** Peças que o Meu dia e a Visão da clínica dividem. */
import { useEffect, useState } from 'react'
import { ChevronRight } from '@/components/icones'
import { Card, Icon } from '@/components/ui'
import { horaCurta } from '@/components/atendimento/partes'
import type { PassoInicial } from '@/components/shell/usePrimeirosPassos'
import { ehDemo } from '@/lib/demo'
import { recursoLiberado } from '@/lib/planos'
import { usePlano } from '@/lib/usePlano'
import { AVISOS_DEMO } from './demo'

/** Meia-noite de hoje em São Paulo, seja qual for o fuso do computador. */
export const inicioDeHoje = () => new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) + 'T00:00:00-03:00')

export const dataPorExtenso = (agora: number) => {
  const d = new Date(agora).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).replace('-feira', '')
  return d.charAt(0).toUpperCase() + d.slice(1)
}

export function Pendencia({ icone, texto, n, apoio, onClick }: { icone: any; texto: string; n: number | null; apoio?: string; onClick?: () => void }) {
  if (n === null) return null
  const dentro = <>
    <Icon icon={icone} size={18} color="var(--icone)" /><span style={{ flex: 1 }}>{texto}{apoio && <small>{apoio}</small>}</span>
    <span style={{ fontWeight: n ? 600 : 400, color: n ? 'var(--texto)' : 'var(--texto-3)' }}>{n}</span>
  </>
  return onClick
    ? <button type="button" className="inicio-pendencia" onClick={onClick}>{dentro}<ChevronRight size={14} color="var(--texto-3)" aria-hidden /></button>
    : <div className="inicio-pendencia" data-parada>{dentro}<span style={{ width: 14 }} /></div>
}

export function PrimeirosPassos({ passos, onAbrir }: { passos: PassoInicial[] | null; onAbrir: () => void }) {
  const proximo = passos?.find(p => !p.feito)
  if (!passos || !proximo) return null
  return (
    <Card onClick={onAbrir}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}><h2 className="inicio-h2" style={{ flex: 1 }}>Primeiros passos</h2><span style={{ fontSize: 13, color: 'var(--texto-3)' }}>{passos.filter(p => p.feito).length} de {passos.length}</span></div>
      <div style={{ marginTop: 6, fontSize: 13, color: 'var(--texto-2)' }}>Próximo: {proximo.titulo.toLowerCase().replace('whatsapp', 'WhatsApp').replace('sofia', 'Sofia')}</div>
    </Card>
  )
}

type Aviso = { id: string; titulo: string; descricao: string | null; hora: string }
const DA_SOFIA = ['confirmacao_recusada', 'confirmacao_ignorada', 'reagendamento_solicitado', 'lista_espera_agendado']

/** Últimos avisos da Sofia: quem pediu para remarcar, quem não vem, quem aceitou a vaga. */
export function SofiaNoWhatsApp({ onAbrir }: { onAbrir: () => void }) {
  const [avisos, setAvisos] = useState<Aviso[]>([])
  const naConta = recursoLiberado(usePlano(), 'sofia')
  useEffect(() => {
    if (ehDemo()) { setAvisos(AVISOS_DEMO.map(a => ({ ...a, hora: new Date(Date.now() - a.minutos * 60000).toISOString() }))); return }
    const ler = () => fetch('/api/notificacoes-sofia?filtro=todas&limite=30').then(r => r.json()).then(d => setAvisos((d.notificacoes || [])
      .filter((n: any) => DA_SOFIA.includes(n.tipo)).slice(0, 4).map((n: any) => ({ id: n.id, titulo: n.titulo, descricao: n.descricao, hora: n.criada_em })))).catch(() => {})
    ler()
    window.addEventListener('focus', ler)
    return () => window.removeEventListener('focus', ler)
  }, [])
  if (!naConta) return null
  return (
    <Card>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 10 }}><h2 className="inicio-h2" style={{ flex: 1 }}>Sofia no WhatsApp</h2><button type="button" className="inicio-link" onClick={onAbrir}>Abrir</button></div>
      {!avisos.length ? <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: 'var(--texto-3)' }}>Pedidos de remarcação e respostas dos pacientes aparecem aqui.</p> : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 14 }}>
          {avisos.map(a => (
            <li key={a.id} style={{ display: 'flex', gap: 12, fontSize: 13.5, lineHeight: 1.45 }}>
              <time dateTime={a.hora} style={{ color: 'var(--texto-3)', fontSize: 13, width: 38, flexShrink: 0 }}>{new Date(a.hora).getTime() >= inicioDeHoje().getTime() ? horaCurta(a.hora) : new Date(a.hora).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</time>
              <span style={{ minWidth: 0 }}>{a.titulo}{a.descricao && <span style={{ display: 'block', color: 'var(--texto-3)', fontSize: 13 }}>{a.descricao}</span>}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export const CSS_INICIO = `
.inicio { display: grid; grid-template-columns: minmax(0,1fr) 312px; gap: 16px; align-items: start; }
.inicio-principal, .inicio-lado { display: grid; grid-template-columns: minmax(0,1fr); gap: 16px; min-width: 0; }
.inicio-h2 { margin: 0; font-size: 15px; font-weight: 600; letter-spacing: -.01em; }
.inicio-link { border: 0; background: none; padding: 4px 2px; font: inherit; font-size: 13px; font-weight: 500; color: var(--azul-texto); cursor: pointer; border-radius: 6px; white-space: nowrap; }
.inicio-link:hover { text-decoration: underline; text-underline-offset: 3px; }
.inicio-tabela { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 13.5px; }
.inicio-tabela th { height: 34px; padding: 0 8px; text-align: left; font-weight: 400; font-size: 13px; color: var(--texto-2); background: var(--apagado); white-space: nowrap; }
.inicio-tabela th:first-child { border-radius: 10px 0 0 10px; } .inicio-tabela th:last-child { border-radius: 0 10px 10px 0; }
.inicio-tabela td { height: 45px; padding: 0 8px; border-bottom: 1px solid var(--linha); color: var(--texto-2); white-space: nowrap; }
.inicio-tabela tr:last-child td { border-bottom: 0; }
.inicio-tabela .hora { color: var(--texto); font-weight: 500; font-variant-numeric: tabular-nums; }
.inicio-tabela .pessoa { display: inline-flex; align-items: center; gap: 10px; border: 0; background: none; padding: 0; font: inherit; font-weight: 500; color: var(--texto); cursor: pointer; text-align: left; border-radius: 8px; }
.inicio-tabela button.pessoa:not(:disabled):hover span:last-child { text-decoration: underline; text-underline-offset: 3px; }
.inicio-tabela [data-encerrada] .hora, .inicio-tabela [data-encerrada] .pessoa { font-weight: 400; color: var(--texto-2); }
.inicio-tabela [data-atual] td { background: var(--azul-suave); }
.inicio-pendencia { display: flex; align-items: center; gap: 12px; box-sizing: border-box; width: calc(100% + 16px); min-height: 46px; margin: 0 -8px; padding: 6px 8px; border: 0; border-radius: 10px; background: none; font: inherit; font-size: 13.5px; color: var(--texto); text-align: left; cursor: pointer; }
.inicio-pendencia:hover { background: var(--apagado); } .inicio-pendencia[data-parada] { cursor: default; background: none; }
.inicio-pendencia small { display: block; font-size: 12.5px; color: var(--texto-3); }
@media (max-width: 1100px) { .inicio { grid-template-columns: minmax(0,1fr); } .inicio-lado { grid-template-columns: repeat(auto-fit,minmax(260px,1fr)); align-items: start; } }
@media (max-width: 760px) { .inicio-tabela .so-largo { display: none; } .inicio-tabela .pessoa { white-space: normal; } .inicio-tabela td { height: 52px; } }
@media (max-width: 480px) { .inicio-tabela th, .inicio-tabela td { padding: 0 6px; } }
`
