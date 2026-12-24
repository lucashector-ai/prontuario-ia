'use client'
/** Peças compartilhadas da página de faturamento. */
import React, { useEffect, useRef, useState } from 'react'
import { Info, Check } from '@/components/icones'
import { tokens as T } from '@/lib/design-tokens'
import { Badge, Icon } from '@/components/ui'
import { STATUS_GUIA, STATUS_LOTE, type StatusGuia, type StatusLote } from '@/lib/tiss/tipos'
import { buscarTuss } from '@/lib/tiss/tuss'

export const brl = (n: number | null | undefined) =>
  (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export const dataBR = (s?: string | null, vazio = 'Sem data') => {
  if (!s) return vazio
  const [a, m, d] = s.slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export const competenciaBR = (c: string) => {
  const [a, m] = (c || '').split('-')
  return a && m ? `${MESES[Number(m) - 1]}/${a}` : 'Sem mês'
}

export function StatusGuiaBadge({ status }: { status: StatusGuia }) {
  const s = STATUS_GUIA[status] || STATUS_GUIA.rascunho
  return <Badge tone={s.tom} dot>{s.label}</Badge>
}
export function StatusLoteBadge({ status }: { status: StatusLote }) {
  const s = STATUS_LOTE[status] || STATUS_LOTE.aberto
  return <Badge tone={s.tom} dot>{s.label}</Badge>
}

/** Aviso honesto sobre o envio (fica em texto discreto). */
export function AvisoEnvio({ style }: { style?: React.CSSProperties }) {
  return (
    <p style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, color: 'var(--texto-3)', margin: 0, lineHeight: 1.45, ...style }}>
      <Icon icon={Info} size={16} style={{ marginTop: 1 }} />
      <span>O envio é feito por você, no portal da operadora, com o arquivo XML baixado aqui. O sistema não envia sozinho.</span>
    </p>
  )
}

const PASSOS = [
  { titulo: 'Cadastre a operadora', texto: 'Registro ANS, seu código de prestador e a tabela de preços.' },
  { titulo: 'Gere as guias das consultas', texto: 'Paciente, carteirinha e procedimento já vêm preenchidos.' },
  { titulo: 'Monte o lote', texto: 'Junte as guias prontas da operadora no mês.' },
  { titulo: 'Baixe o XML e envie', texto: 'Envie o arquivo no portal da operadora e registre o retorno aqui.' },
]

/** Estado vazio que ensina o fluxo. `atual` = passo em que a clínica está (1 a 4). */
export function PassosFluxo({ atual, acao }: { atual: number; acao?: React.ReactNode }) {
  return (
    <div className="fat-passos">
      <ol>
        {PASSOS.map((p, i) => {
          const n = i + 1
          return (
            <li key={n} aria-current={n === atual ? 'step' : undefined}>
              <span className="fat-passo-n">{n < atual ? <Icon icon={Check} size={14} /> : n}</span>
              <span>
                <b>{p.titulo}</b>{n < atual && <span className="sr-only"> (feito)</span>}
                <small>{p.texto}</small>
              </span>
            </li>
          )
        })}
      </ol>
      {acao}
    </div>
  )
}

/** Cartão das listas: abas à esquerda, filtros à direita e a tabela embaixo. */
export function CartaoLista({ abas, filtros, children }: { abas: React.ReactNode; filtros?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="fat-cartao">
      <div className="fat-topo">{abas}{filtros && <div className="fat-filtros">{filtros}</div>}</div>
      {children}
    </section>
  )
}

export function EsqueletoLista({ linhas = 6 }: { linhas?: number }) {
  return (
    <div aria-busy="true" aria-label="Carregando" style={{ display: 'grid', gap: 8, padding: '0 8px 8px' }}>
      {Array.from({ length: linhas }, (_, i) => <div key={i} className="c360-skel" style={{ height: 36, borderRadius: 10 }} />)}
    </div>
  )
}

/** Ação de linha em texto azul ("Recorrer", "Completar"). */
export function AcaoLinha({ children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className="fat-acao" {...p}>{children}</button>
}

/** Rodapé da tabela: quantidade e total, como no extrato. */
export function RodapeLista({ n, total, nome = 'guia' }: { n: number; total?: number; nome?: string }) {
  return (
    <div className="fat-rodape">
      <span>{n} {nome}{n === 1 ? '' : 's'}</span>
      {total !== undefined && <span>Total <b>{brl(total)}</b></span>}
    </div>
  )
}

/** Mensagens de erro inline (vermelho) abaixo de um campo. */
export function ErroCampo({ msgs }: { msgs: string[] }) {
  if (!msgs.length) return null
  return <span style={{ fontSize: 12, color: T.status.danger, lineHeight: 1.35 }}>{msgs.join(' ')}</span>
}

export const estiloErro = (tem: boolean): React.CSSProperties =>
  tem ? { borderColor: T.status.danger, boxShadow: `0 0 0 3px ${T.status.dangerBg}` } : {}

/**
 * Campo de código TUSS com autocomplete (tabela de preços da operadora primeiro,
 * depois a lista curada). Popover: raio 14, sombra lg.
 */
export function TussInput({ codigo, onEscolher, onDigitar, extras, erro, placeholder = 'Código ou nome' }: {
  codigo: string
  onEscolher: (i: { codigo: string; descricao: string; valor?: number }) => void
  onDigitar: (codigo: string) => void
  extras: Array<{ codigo: string; descricao: string; valor?: number }>
  erro?: boolean
  placeholder?: string
}) {
  const [aberto, setAberto] = useState(false)
  const [termo, setTermo] = useState(codigo)
  const [foco, setFoco] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { setTermo(codigo) }, [codigo])
  useEffect(() => {
    const fora = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false) }
    document.addEventListener('mousedown', fora)
    return () => document.removeEventListener('mousedown', fora)
  }, [])
  const itens = aberto ? buscarTuss(termo === codigo && /^\d{8}$/.test(codigo) ? '' : termo, extras, 8) : []
  const escolher = (i: { codigo: string; descricao: string; valor?: number }) => { onEscolher(i); setTermo(i.codigo); setAberto(false) }
  return (
    <div ref={ref} style={{ position: 'relative', minWidth: 0 }}>
      <input
        value={termo}
        placeholder={placeholder}
        aria-label="Código TUSS"
        className="mono"
        onFocus={() => { setAberto(true); setFoco(0) }}
        onChange={(e) => {
          const v = e.target.value
          setTermo(v); setAberto(true); setFoco(0)
          if (/^\d{0,10}$/.test(v.replace(/[.\-\s]/g, ''))) onDigitar(v.replace(/\D/g, ''))
        }}
        onKeyDown={(e) => {
          if (!itens.length) return
          if (e.key === 'ArrowDown') { e.preventDefault(); setFoco(f => Math.min(itens.length - 1, f + 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setFoco(f => Math.max(0, f - 1)) }
          if (e.key === 'Enter') { e.preventDefault(); escolher(itens[foco]) }
          if (e.key === 'Escape') setAberto(false)
        }}
        style={{
          width: '100%', boxSizing: 'border-box', height: 38, padding: '0 10px', borderRadius: T.radius.input,
          border: `1px solid ${T.border.default}`, fontSize: 13, outline: 'none', background: '#fff', color: T.text.primary,
          ...estiloErro(!!erro),
        }}
      />
      {aberto && itens.length > 0 && (
        <div style={{
          position: 'absolute', zIndex: 20, top: 'calc(100% + 6px)', left: 0, width: 'min(420px, 80vw)', background: '#fff',
          border: `1px solid ${T.border.default}`, borderRadius: T.radius.xl, boxShadow: T.shadow.lg, padding: 6, maxHeight: 300, overflowY: 'auto',
        }}>
          {itens.map((i, k) => (
            <button key={i.codigo} type="button" onMouseDown={(e) => { e.preventDefault(); escolher(i) }} onMouseEnter={() => setFoco(k)}
              style={{
                display: 'flex', width: '100%', gap: 10, alignItems: 'baseline', textAlign: 'left', padding: '8px 10px', border: 'none',
                borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit', background: k === foco ? T.bg.hover : 'transparent',
              }}>
              <span className="mono" style={{ fontSize: 12.5, color: T.text.primary, fontWeight: 500, flexShrink: 0 }}>{i.codigo}</span>
              <span style={{ flex: 1, fontSize: 12.5, color: T.text.strong, lineHeight: 1.35 }}>{i.descricao}</span>
              {i.daTabela && i.valor ? <span style={{ fontSize: 12, color: T.text.secondary, flexShrink: 0 }}>{brl(i.valor)}</span> : null}
            </button>
          ))}
          <p style={{ margin: '4px 10px 4px', fontSize: 12, color: T.text.tertiary }}>Lista de referência. Confira na tabela TUSS vigente e no contrato da operadora.</p>
        </div>
      )}
    </div>
  )
}

/** Estilos das listas da página (viram blocos abaixo de 760px). */
export const CSS_FATURAMENTO = `
.fat { display: flex; flex-direction: column; gap: 16px; }
.fat-cartao { background: #fff; border: 1px solid ${T.border.default}; border-radius: 16px; padding: 14px 12px 8px; min-width: 0; }
.fat-topo { display: flex; align-items: center; gap: 10px 16px; flex-wrap: wrap; padding: 0 4px; margin-bottom: 14px; }
.fat-filtros { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-left: auto; min-width: 0; }
.fat-filtros select { min-height: 34px !important; height: 34px; padding-top: 0 !important; padding-bottom: 0 !important; font-size: 13px !important; }
.fat-tit { margin: 0; font-size: 15px; font-weight: 600; letter-spacing: -.01em; color: var(--texto); }
.fat-cab, .fat-linha { display: grid; align-items: center; gap: 12px; padding: 0 8px; }
.fat-cab { height: 34px; font-size: 13px; color: var(--texto-2); background: var(--apagado); border-radius: 10px; }
.fat-linha { min-height: 45px; box-sizing: border-box; padding-top: 5px; padding-bottom: 5px; border-bottom: 1px solid var(--linha); font-size: 13.5px; color: var(--texto-2); font-variant-numeric: tabular-nums; }
.fat-linha > span { min-width: 0; }
.fat-linha.clicavel { cursor: pointer; }
.fat-linha.clicavel:hover { background: var(--passar); }
.fat-linha.selecionada { background: var(--azul-suave); }
.fat-linha .corta { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fat-nome { display: block; max-width: 100%; padding: 0; border: 0; background: none; font: inherit; font-weight: 500; color: var(--texto); text-align: left; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fat-linha small { display: block; font-size: 12.5px; line-height: 1.4; color: var(--texto-3); }
.fat-linha .forte { font-weight: 500; color: var(--texto); }
.fat-num { text-align: right; }
.fat-num + span:not(.fat-num) { padding-left: 16px; }
.fat-rotulo { display: none; }
.fat-so-celular { display: none; }
.fat-acoes { display: flex; gap: 14px; justify-content: flex-end; flex-wrap: wrap; }
.fat-acao { padding: 4px 0; border: 0; background: none; font: inherit; font-size: 13px; font-weight: 500; color: var(--azul-texto); cursor: pointer; white-space: nowrap; }
.fat-acao:hover { text-decoration: underline; } .fat-acao:disabled { opacity: .45; cursor: not-allowed; }
.fat-dentro { margin: 0 0 0 42px; }
.fat-novo { display: grid; grid-template-columns: 180px minmax(0,1fr) 120px auto; gap: 8px; padding: 14px 8px 8px; border-top: 1px solid var(--linha); align-items: start; }
.fat-rodape { display: flex; justify-content: space-between; gap: 12px; padding: 14px 8px 10px; font-size: 13.5px; color: var(--texto-2); font-variant-numeric: tabular-nums; }
.fat-rodape b { font-weight: 600; color: var(--texto); }
.fat-vazio { margin: 0; padding: 32px 16px; text-align: center; font-size: 13.5px; color: var(--texto-3); }
.fat-selecao { display: flex; align-items: center; gap: 8px 12px; flex-wrap: wrap; margin: 0 0 12px; padding: 8px 8px 8px 14px; border-radius: 10px; background: var(--azul-suave); font-size: 13px; color: var(--texto-2); }
.fat-selecao b { font-weight: 600; color: var(--texto); }
.fat-passos { padding: 20px 8px 24px; display: flex; flex-direction: column; align-items: flex-start; gap: 24px; }
.fat-passos ol { list-style: none; margin: 0; padding: 0; width: 100%; display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 24px; }
.fat-passos li { display: flex; gap: 12px; font-size: 13.5px; color: var(--texto-2); }
.fat-passos b { font-weight: 500; }
.fat-passos small { display: block; margin-top: 2px; font-size: 13px; line-height: 1.45; color: var(--texto-3); }
.fat-passo-n { flex: none; width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; font-size: 12.5px; font-weight: 500; background: var(--apagado); color: var(--texto-2); }
.fat-passos li[aria-current] b { font-weight: 600; color: var(--texto); }
.fat-passos li[aria-current] .fat-passo-n { background: var(--azul-suave); color: var(--azul-texto); }
.fat-g { grid-template-columns: 16px 56px minmax(0,1.5fr) minmax(0,1fr) minmax(0,1.3fr) 92px 100px 116px 76px; }
.fat-r { grid-template-columns: 56px minmax(0,1.7fr) minmax(0,1fr) 96px 96px 132px 236px; }
@media (max-width: 1180px) and (min-width: 761px) {
  .fat-medio { display: none !important; }
  .fat-g { grid-template-columns: 16px 40px minmax(0,1.4fr) minmax(0,1fr) 84px 96px 108px 72px; }
  .fat-r { grid-template-columns: 40px minmax(0,1.7fr) minmax(0,1fr) 84px 122px 118px; }
  .fat-acoes { gap: 0 12px; }
}
@media (max-width: 1023px) { .fat-passos ol { grid-template-columns: repeat(2,minmax(0,1fr)); } }
@media (max-width: 760px) {
  .fat-passos ol { grid-template-columns: minmax(0,1fr); gap: 16px; }
  .fat-filtros { margin-left: 0; width: 100%; }
  .fat-filtros > * { flex: 1 1 130px !important; width: auto !important; min-width: 0; }
  .fat-cab { display: none; }
  .fat-linha { grid-template-columns: repeat(2,minmax(0,1fr)) !important; gap: 8px 12px; padding: 12px 8px; }
  .fat-linha > .fat-largo { grid-column: 1 / -1; }
  .fat-rotulo { display: block; font-size: 12.5px; color: var(--texto-3); }
  .fat-num { text-align: left; }
  .fat-num + span:not(.fat-num) { padding-left: 0; }
  .fat-acoes { justify-content: flex-start; grid-column: 1 / -1; }
  .fat-acao { min-height: 40px; }
  .fat-esconde-mobile { display: none !important; }
  .fat-so-celular { display: inline-flex; }
  .fat-novo { grid-template-columns: repeat(2,minmax(0,1fr)); }
  .fat-dentro { margin-left: 0; padding-left: 12px; border-left: 2px solid var(--linha); }
}
`
