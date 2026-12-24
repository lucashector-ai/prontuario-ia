'use client'
/** Peças das telas de números (Relatórios, Atendimento do dia, Convênios): cartão de número, seção, tabela, dica. */
import { useState } from 'react'
import type { LucideIcon } from '@/components/icones'
import { FileSpreadsheet, Info } from '@/components/icones'
import { tokens } from '@/lib/design-tokens'
import { Button, Icon } from '@/components/ui'

export const T = tokens

const CSS = `
.rel-secao { background: #fff; border: 1px solid ${T.border.default}; border-radius: 16px; padding: 20px; display: flex; flex-direction: column; gap: 16px; min-width: 0; scroll-margin-top: 16px; }
.rel-solta { background: none; border: 0; border-radius: 0; padding: 0; }
.rel-topo { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; min-height: 30px; }
.rel-topo h2, .rel-h3 { margin: 0; font-size: 15px; font-weight: 600; letter-spacing: -.01em; color: var(--texto); }
.rel-h3 { font-size: 13.5px; margin-bottom: 12px; }
.rel-apoio { margin: 2px 0 0; font-size: 13px; color: var(--texto-3); line-height: 1.45; }
.rel-numeros { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 16px; }
.rel-numeros[data-colunas="3"] { grid-template-columns: repeat(3,minmax(0,1fr)); }
.rel-numero { min-width: 0; box-sizing: border-box; background: #fff; border: 1px solid ${T.border.default}; border-radius: 16px; padding: 14px 20px 15px; }
.rel-numero .rotulo { display: flex; align-items: center; gap: 10px; font-size: 13px; color: var(--texto-2); min-height: 22px; }
.rel-numero .rotulo > svg { color: var(--icone); }
.rel-numero .valor { margin-top: 6px; font-size: 24px; font-weight: 600; letter-spacing: -.02em; line-height: 1.3; color: var(--texto); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.rel-numero .apoio { font-size: 12.5px; color: var(--texto-3); line-height: 1.45; }
.rel-tabela { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 13.5px; font-variant-numeric: tabular-nums; }
.rel-tabela th { height: 34px; padding: 0 8px; text-align: right; font-weight: 400; font-size: 13px; color: var(--texto-2); background: var(--apagado); white-space: nowrap; }
.rel-tabela th:first-child { border-radius: 10px 0 0 10px; } .rel-tabela th:last-child { border-radius: 0 10px 10px 0; }
.rel-tabela th:first-child, .rel-tabela td:first-child, .rel-tabela .esq { text-align: left; }
.rel-tabela td { height: 45px; padding: 0 8px; text-align: right; border-bottom: 1px solid var(--linha); color: var(--texto); white-space: nowrap; }
.rel-tabela tbody tr:last-child td { border-bottom: 0; }
.rel-tabela .suave { color: var(--texto-3); }
.rel-duas { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 16px; }
@media (max-width: 1023px) { .rel-numeros, .rel-numeros[data-colunas="3"] { grid-template-columns: repeat(2,minmax(0,1fr)); } .rel-duas { grid-template-columns: minmax(0,1fr); } }
@media (max-width: 760px) { .rel-numeros, .rel-numeros[data-colunas="3"] { gap: 10px; } .rel-numero { padding: 12px 14px; } .rel-numero .rotulo { gap: 8px; } .rel-numero .rotulo > svg { display: none; } .rel-numero .valor { font-size: 21px; } .rel-secao:not(.rel-solta) { padding: 16px; } .rel-tabela .so-largo { display: none; } }
`
/** Estilo das peças acima. Uma vez por página. */
export function EstiloRelatorios() { return <style dangerouslySetInnerHTML={{ __html: CSS }} /> }

export function Secao({ id, titulo, descricao, acoes, onCsv, solta, children }: {
  id: string
  titulo: string
  descricao?: string
  acoes?: React.ReactNode
  onCsv?: () => void
  solta?: boolean // sem moldura: o conteúdo já é feito de cartões
  children: React.ReactNode
}) {
  return (
    <section id={id} className={`rel-secao${solta ? ' rel-solta' : ''}`} aria-labelledby={`${id}-titulo`}>
      <div className="rel-topo">
        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
          <h2 id={`${id}-titulo`}>{titulo}</h2>
          {descricao && <p className="rel-apoio">{descricao}</p>}
        </div>
        <div className="rel-noprint" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          {acoes}
          {onCsv && <Button size="sm" variant="secondary" icon={FileSpreadsheet} onClick={onCsv} aria-label={`Baixar ${titulo} em CSV`}>Baixar CSV</Button>}
        </div>
      </div>
      {children}
    </section>
  )
}

/** Dica escura ao passar o mouse ou focar. */
export function Dica({ conteudo, children, largura = 220, lado = 'cima', style, rotulo }: {
  conteudo: React.ReactNode
  children: React.ReactNode
  largura?: number
  lado?: 'cima' | 'baixo'
  style?: React.CSSProperties
  rotulo?: string
}) {
  const [on, setOn] = useState(false)
  return (
    <span
      tabIndex={0}
      aria-label={rotulo}
      onMouseEnter={() => setOn(true)} onMouseLeave={() => setOn(false)}
      onFocus={() => setOn(true)} onBlur={() => setOn(false)}
      style={{ position: 'relative', display: 'inline-flex', borderRadius: 6, ...style }}
    >
      {children}
      {on && (
        <span role="tooltip" style={{
          position: 'absolute', left: '50%', transform: 'translateX(-50%)', zIndex: 30, width: 'max-content',
          maxWidth: `min(${largura}px, 80vw)`, ...(lado === 'cima' ? { bottom: 'calc(100% + 8px)' } : { top: 'calc(100% + 8px)' }),
          background: T.night[800], color: '#fff', borderRadius: 10, padding: '9px 11px', fontSize: 12.5, lineHeight: 1.45,
          fontWeight: 400, textAlign: 'left', boxShadow: T.shadow.lg, pointerEvents: 'none', whiteSpace: 'normal',
        }}>{conteudo}</span>
      )}
    </span>
  )
}

export function InfoDica({ texto, largura = 260 }: { texto: React.ReactNode; largura?: number }) {
  return (
    <Dica conteudo={texto} largura={largura} rotulo="Como é calculado" lado="baixo">
      <Info size={14} strokeWidth={1.6} color={T.text.tertiary} style={{ cursor: 'help' }} aria-hidden />
    </Dica>
  )
}

export function Numeros({ colunas = 4, children }: { colunas?: 3 | 4; children: React.ReactNode }) {
  return <div className="rel-numeros" data-colunas={colunas}>{children}</div>
}

/** Cartão de número: rótulo com ícone cinza, valor e uma linha de apoio. */
export function Numero({ label, valor, apoio, icon, carregando, dica }: {
  label: string
  valor: React.ReactNode
  apoio?: React.ReactNode
  icon: LucideIcon
  carregando?: boolean
  dica?: React.ReactNode
}) {
  return (
    <div className="rel-numero" aria-busy={carregando || undefined}>
      <div className="rotulo"><Icon icon={icon} size={19} /><span>{label}</span>{dica && <InfoDica texto={dica} />}</div>
      {carregando ? (
        <>
          <div className="c360-skel" style={{ marginTop: 10, height: 24, width: '50%', borderRadius: 8 }} />
          <div className="c360-skel" style={{ marginTop: 8, height: 14, width: '75%', borderRadius: 6 }} />
        </>
      ) : (
        <>
          <div className="valor">{valor}</div>
          {apoio && <div className="apoio">{apoio}</div>}
        </>
      )}
    </div>
  )
}

export function SkeletonBloco({ altura = 200 }: { altura?: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} aria-busy="true" aria-label="Carregando">
      <span className="c360-skel" style={{ height: 14, width: '40%', borderRadius: 6 }} />
      <span className="c360-skel" style={{ height: altura, borderRadius: 10 }} />
    </div>
  )
}

export const nf = (n: number) => n.toLocaleString('pt-BR')
export const pctTxt = (v: number | null, casas = 0) => v === null ? 'Sem dados' : `${(v * 100).toFixed(casas).replace('.', ',')}%`
export const horasTxt = (min: number) => {
  const h = Math.floor(min / 60), m = Math.round(min % 60)
  return h ? `${h}h${m ? String(m).padStart(2, '0') : ''}` : `${m} min`
}
