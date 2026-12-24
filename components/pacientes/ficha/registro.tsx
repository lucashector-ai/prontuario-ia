'use client'
/** Uma consulta por escrito: SOAP, hipóteses, CIDs, transcrição e PDF. Usada nas abas Consultas e Prontuário. */
import { useState } from 'react'
import Link from 'next/link'
import { ChevronDown, Download, Video } from '@/components/icones'
import { HipotesesCard } from '@/components/HipotesesCard'
import { Badge, Icon } from '@/components/ui'
import { avisoDemo, comDemo } from '@/lib/demo'

export const SECOES = [['subjetivo', 'Subjetivo'], ['objetivo', 'Objetivo'], ['avaliacao', 'Avaliação'], ['plano', 'Plano']] as const
export const ehTele = (c: any) => !!(c.meet_link || c.sala_id)
export const tituloConsulta = (c: any) => c.diagnostico_principal || (Array.isArray(c.cids) && c.cids[0]?.descricao) || c.motivo || 'Consulta'
export const dataHora = (s: string) => { const t = new Date(s).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }); return t.charAt(0).toUpperCase() + t.slice(1) }

/** Rascunho ainda não vale como prontuário: aparece com texto e leva para a assinatura. */
export function Assinatura({ c, comLink }: { c: any; comLink?: boolean }) {
  if (c.assinatura === 'assinado') return comLink ? <Badge tone="success" dot>Assinado</Badge> : null
  if (c.assinatura !== 'rascunho') return null
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><Badge tone="warning" dot>Rascunho</Badge>{comLink && <Link className="gc-link" href={comDemo('/historico?assinar=1')}>Revisar e assinar</Link>}</span>
}

export function LinkPdf({ c, medicoId, demo, onAbrir }: { c: any; medicoId?: string; demo: boolean; onAbrir: (id: string) => void }) {
  return (
    <a className="gc-link" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} target="_blank" rel="noreferrer"
      href={`/api/pdf-prontuario?consulta_id=${c.id}&medico_id=${c.medico_id || medicoId || ''}`}
      onClick={e => { if (demo) { e.preventDefault(); avisoDemo('Demonstração: o PDF sai das consultas reais.'); return } onAbrir(c.id) }}>
      <Icon icon={Download} size={15} />Baixar PDF
    </a>
  )
}

export function Registro({ c, medico, pdf, children }: { c: any; medico?: string; pdf: React.ReactNode; children?: React.ReactNode }) {
  const [aberta, setAberta] = useState(false)
  return (
    <article className="ficha-registro">
      <header>
        <div style={{ flex: '1 1 240px', minWidth: 0 }}>
          <h3>{dataHora(c.criado_em)}</h3>
          <p>{[medico, ehTele(c) ? 'Teleconsulta' : 'Consulta presencial'].filter(Boolean).join(', ')}</p>
        </div>
        <Assinatura c={c} comLink />
        {pdf}
      </header>
      {Array.isArray(c.alertas) && c.alertas.length > 0 && <p className="alerta"><b>Alertas:</b> {c.alertas.map((a: any) => typeof a === 'string' ? a : a?.texto || a?.descricao || '').filter(Boolean).join('; ')}</p>}
      <dl>{SECOES.map(([k, t]) => <div key={k}><dt>{t}</dt><dd>{c[k] || <span style={{ color: 'var(--texto-3)' }}>Não preenchido</span>}</dd></div>)}
        {c.receita?.trim() && <div><dt>Remédios ditos na consulta</dt><dd>{c.receita}</dd></div>}</dl>
      <HipotesesCard hipoteses={c.hipoteses} />
      {c.cids?.length > 0 && <div><div className="rotulo">CID-10</div><Cids cids={c.cids} completo /></div>}
      {c.transcricao && (
        <div>
          <button type="button" className="gc-link" aria-expanded={aberta} onClick={() => setAberta(v => !v)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {aberta ? 'Esconder transcrição' : 'Ver transcrição'}<Icon icon={ChevronDown} size={14} style={{ transform: aberta ? 'rotate(180deg)' : 'none' }} />
          </button>
          {aberta && <div className="transcricao" tabIndex={0}>{c.transcricao}</div>}
        </div>
      )}
      {children}
    </article>
  )
}

export function Cids({ cids, completo }: { cids: any[]; completo?: boolean }) {
  return <span className="ficha-cids">{(cids || []).map((x, i) => <span key={i}><b>{x.codigo || String(x)}</b>{completo && x.descricao ? ` ${x.descricao}` : ''}</span>)}</span>
}

export function TeleMarca({ c }: { c: any }) { return ehTele(c) ? <Icon icon={Video} size={15} color="var(--icone)" /> : null }

export const CSS_FICHA = `
.ficha-cabeca { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; padding: 20px 20px 16px; }
.ficha-cabeca h2 { margin: 0; font-size: 21px; font-weight: 600; letter-spacing: -.022em; } .ficha-cabeca p { margin: 3px 0 0; font-size: 13.5px; color: var(--texto-2); }
.ficha-foto { position: relative; padding: 0; border: 0; background: none; border-radius: 50%; cursor: pointer; flex-shrink: 0; }
.ficha-foto .cam { position: absolute; right: -2px; bottom: -2px; width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; background: #fff; border: 1px solid var(--contorno); color: var(--texto-2); }
.ficha-atalhos { display: flex; gap: 8px; flex-wrap: wrap; padding: 0 20px 16px; }
.ficha-consultas { list-style: none; margin: 0; padding: 0 12px 8px; }
.ficha-consultas li + li { border-top: 1px solid var(--linha); }
.ficha-consultas button { display: grid; grid-template-columns: 96px minmax(0,1fr) auto; gap: 12px; align-items: start; width: 100%; padding: 13px 8px; border: 0; border-radius: 10px; background: none; font: inherit; font-size: 13.5px; text-align: left; color: var(--texto-2); cursor: pointer; }
.ficha-consultas button:hover { background: var(--passar); } .ficha-consultas b { display: block; font-weight: 500; color: var(--texto); } .ficha-consultas .res { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.5; margin-top: 2px; }
.ficha-lista { display: grid; grid-template-columns: 300px minmax(0,1fr); gap: 16px; align-items: start; }
.ficha-item { display: grid; gap: 4px; width: 100%; padding: 12px 14px; border: 0; border-radius: 12px; background: none; font: inherit; font-size: 13.5px; text-align: left; color: var(--texto-2); cursor: pointer; } .ficha-item:hover { background: var(--passar); } .ficha-item[aria-current] { background: var(--azul-suave); } .ficha-item b { font-weight: 500; color: var(--texto); }
.ficha-registro { display: grid; gap: 18px; padding: 20px; } .ficha-registro header { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.ficha-registro h3 { margin: 0; font-size: 15px; font-weight: 600; letter-spacing: -.01em; } .ficha-registro header p { margin: 2px 0 0; font-size: 13px; color: var(--texto-2); }
.ficha-registro dl { margin: 0; display: grid; gap: 16px; } .ficha-registro dt, .ficha-registro .rotulo { font-size: 13px; color: var(--texto-2); margin-bottom: 4px; } .ficha-registro dd { margin: 0; font-size: 14px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.ficha-registro .alerta { margin: 0; font-size: 13.5px; line-height: 1.5; color: var(--erro); }
.ficha-registro .transcricao { margin-top: 8px; max-height: 220px; overflow: auto; padding: 12px 14px; border-radius: 12px; background: var(--apagado); font-size: 13px; line-height: 1.7; white-space: pre-wrap; }
.ficha-cids { display: inline-flex; gap: 6px 14px; flex-wrap: wrap; font-size: 13.5px; color: var(--texto-2); } .ficha-cids b { font-weight: 500; color: var(--azul-texto); }
.ficha-tempo { list-style: none; margin: 0; padding: 20px; } .ficha-tempo li { position: relative; padding: 0 0 22px 24px; font-size: 13.5px; line-height: 1.55; color: var(--texto-2); }
.ficha-tempo li::before { content: ''; position: absolute; left: 2px; top: 6px; width: 9px; height: 9px; border-radius: 50%; background: var(--azul); } .ficha-tempo li:not(:last-child)::after { content: ''; position: absolute; left: 6px; top: 20px; bottom: -4px; width: 1px; background: var(--contorno); } .ficha-tempo li:last-child { padding-bottom: 0; }
.ficha-lado ul { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 8px; font-size: 13.5px; line-height: 1.45; }
.ficha-alergia { display: none; }
@media (max-width: 1100px) { .ficha-alergia { display: flex; gap: 8px; margin: 0 20px 16px; font-size: 14px; line-height: 1.45; font-weight: 600; color: var(--erro); } }
@media (max-width: 1000px) { .ficha-lista { grid-template-columns: minmax(0,1fr); } .ficha-lista[data-aberta] .indice { display: none; } }
@media (min-width: 1001px) { .ficha-lista .voltar { display: none; } }
@media (max-width: 760px) { .ficha-consultas button { grid-template-columns: minmax(0,1fr); gap: 4px; } .ficha-atalhos { display: grid; grid-template-columns: 1fr 1fr; } .ficha-atalhos > :first-child { grid-column: 1 / -1; } .ficha-atalhos > * { min-height: 40px; justify-content: center; padding: 0 8px !important; } .ficha-atalhos img { height: 11px !important; } }
`
