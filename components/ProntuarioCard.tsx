'use client'
/**
 * O prontuário em linhas (rótulo à esquerda, texto à direita). Com `onEditar`, o texto é editável no lugar.
 * Usado na Nova consulta, no Consultório, no Ditado e no Histórico.
 */
import { useLayoutEffect, useRef } from 'react'
import { CircleAlert, TriangleAlert } from '@/components/icones'
import { PARTES, temConteudo, type CampoSoap, type Prontuario } from '@/components/consulta/useConsulta'

/** Texto que cresce com o conteúdo, sem caixa. */
function Texto({ valor, rotulo, onChange }: { valor: string; rotulo: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ajusta = () => { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px' }
    ajusta()
    const o = new ResizeObserver(([e]) => { if (e.contentRect.width !== largura) { largura = e.contentRect.width; ajusta() } })
    let largura = el.clientWidth
    o.observe(el)
    return () => o.disconnect()
  }, [valor])
  return <textarea ref={ref} className="pc-texto" aria-label={rotulo} value={valor} onChange={e => onChange(e.target.value)} rows={1} placeholder="Escreva aqui" />
}

function Linha({ titulo, children }: { titulo: React.ReactNode; children: React.ReactNode }) {
  return <section className="pc-linha"><h3>{titulo}</h3><div className="pc-valor">{children}</div></section>
}

const CHANCE: Record<string, string> = { alta: 'mais provável', media: 'possível', 'média': 'possível', baixa: 'menos provável' }

export function ProntuarioCard({ prontuario, nomeModelo, onEditar, onEditarSecao, acao }: {
  prontuario: Prontuario
  nomeModelo?: string
  onEditar?: (campo: CampoSoap, valor: string) => void
  onEditarSecao?: (i: number, conteudo: string) => void
  /** Ação de cada parte (ex.: copiar). */
  acao?: (titulo: string, texto: string) => React.ReactNode
}) {
  const secoes = Array.isArray(prontuario.secoes) ? prontuario.secoes : []
  const linha = (k: string, titulo: string, texto: string, mudar?: (v: string) => void) => (
    <Linha key={k} titulo={<>{titulo}{acao && temConteudo(texto) && acao(titulo, texto)}</>}>
      {mudar ? <Texto valor={texto} rotulo={titulo} onChange={mudar} /> : <p style={temConteudo(texto) ? undefined : { color: 'var(--texto-3)' }}>{texto || 'Não mencionado na consulta'}</p>}
    </Linha>
  )
  const soap = PARTES.map(({ campo, titulo }) => linha(campo, titulo, prontuario[campo] || '', onEditar && (v => onEditar(campo, v))))
  return (
    <div className="pc">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {!!prontuario.alertas?.length && (
        <div className="pc-aviso" role="note">
          <TriangleAlert size={18} aria-hidden />
          <div><b>Atenção</b>{prontuario.alertas.map((a, i) => <div key={i}>{a}</div>)}</div>
        </div>
      )}
      {prontuario.resumo_copiloto && <div className="pc-aviso pc-neutro" role="note"><CircleAlert size={18} aria-hidden /><div><b>Comparado com as consultas anteriores</b><div>{prontuario.resumo_copiloto}</div></div></div>}

      {secoes.length > 0 ? <>
        {nomeModelo && <p className="pc-modelo">Modelo {nomeModelo}</p>}
        {secoes.map((s, i) => linha('s' + i, s.titulo, s.conteudo || '', onEditarSecao && (v => onEditarSecao(i, v))))}
        <details className="pc-resumo">
          <summary>Resumo em quatro partes, usado no histórico e nos relatórios</summary>
          {soap}
        </details>
      </> : soap}

      {!!prontuario.cids?.length && (
        <Linha titulo="CID sugerido">
          <ul className="pc-cids">{prontuario.cids.map((c, i) => <li key={i} title={c.justificativa || undefined}><b>{c.codigo}</b>{c.descricao}</li>)}</ul>
        </Linha>
      )}
      {Array.isArray(prontuario.hipoteses) && prontuario.hipoteses.length > 0 && (
        <Linha titulo="Hipóteses da IA">
          <ul className="pc-hipoteses">
            {prontuario.hipoteses.map((h: any, i) => (
              <li key={i}><b>{h.nome || h.descricao || h.titulo || String(h)}</b>{h.probabilidade && <span>, {CHANCE[String(h.probabilidade).toLowerCase()] || String(h.probabilidade).toLowerCase()}</span>}{h.justificativa && <div>{h.justificativa}</div>}</li>
            ))}
          </ul>
        </Linha>
      )}
    </div>
  )
}

const CSS = `
.pc { display: flex; flex-direction: column; min-width: 0; }
.pc-linha { display: flex; gap: 20px; padding: 16px 0; border-bottom: 1px solid var(--linha); min-width: 0; }
.pc > .pc-linha:last-of-type { border-bottom: 0; }
.pc-linha h3 { margin: 0; width: 140px; flex: none; font-size: 13px; font-weight: 500; line-height: 1.7; color: var(--texto-3); }
.pc-valor { flex: 1; min-width: 0; font-size: 14px; line-height: 1.6; color: var(--texto); }
.pc-valor p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.pc textarea.pc-texto { display: block; width: calc(100% + 16px); box-sizing: border-box; margin: -6px -8px; padding: 6px 8px; border: 0; border-radius: 8px; outline: 0; resize: none; overflow: hidden; background: none; font: inherit; line-height: 1.6; color: inherit; transition: background-color .2s, box-shadow .2s; }
.pc textarea.pc-texto:hover { background: var(--apagado); }
.pc textarea.pc-texto:focus { background: #fff; box-shadow: 0 0 0 1px var(--azul); }
.pc-cids { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
.pc-cids li { display: inline-flex; gap: 8px; padding: 4px 10px; border: 1px solid var(--contorno); border-radius: 8px; font-size: 13px; font-weight: 500; }
.pc-cids b { font-weight: 500; color: var(--texto-3); font-variant-numeric: tabular-nums; }
.pc-hipoteses { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.pc-hipoteses b { font-weight: 500; } .pc-hipoteses span, .pc-hipoteses div { color: var(--texto-2); font-size: 13.5px; }
.pc-aviso { display: flex; gap: 10px; margin: 12px 0 4px; padding: 12px 14px; border-radius: 12px; background: var(--atencao-fundo); font-size: 13.5px; line-height: 1.5; color: var(--texto); }
.pc-aviso svg { flex: none; margin-top: 1px; color: var(--atencao); } .pc-aviso b { display: block; font-weight: 600; }
.pc-neutro { background: var(--apagado); } .pc-neutro svg { color: var(--icone); }
.pc-modelo { margin: 14px 0 0; font-size: 13px; color: var(--texto-3); }
.pc-resumo { padding: 4px 0; border-bottom: 1px solid var(--linha); } .pc-resumo summary { padding: 12px 0; font-size: 13px; font-weight: 500; color: var(--texto-2); cursor: pointer; }
.pc-resumo .pc-linha:last-child { border-bottom: 0; }
@media (max-width: 760px) { .pc-linha { flex-direction: column; gap: 6px; } .pc-linha h3 { width: auto; } .pc-valor { font-size: 15px; } }
`
