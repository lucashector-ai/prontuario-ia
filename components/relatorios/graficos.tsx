'use client'
/** Gráficos de uma cor só. O valor aparece no canto do cartão, na dica ao passar ou focar, e em uma tabela para leitor de tela. */
import { useState } from 'react'
import { T, nf } from './comuns'

export type ItemBarra = { rotulo: string; valor: number; dica?: string; detalhe?: [string, string | number][]; futuro?: boolean }

const CSS = `
.gb { position: relative; border-radius: 10px; }
.gb-area { position: relative; margin-left: 40px; }
.gb-linha { position: absolute; left: 0; right: 0; border-top: 1px dashed var(--linha); }
.gb-linha span { position: absolute; right: calc(100% + 10px); top: -9px; font-size: 12.5px; color: var(--texto-3); font-variant-numeric: tabular-nums; white-space: nowrap; }
.gb-linha.base { border-top-style: solid; }
.gb-colunas { position: absolute; inset: 0; display: flex; }
.gb-coluna { flex: 1; min-width: 0; height: 100%; display: flex; align-items: flex-end; justify-content: center; position: relative; padding: 0; border-radius: 6px; }
.gb-barra { width: min(40px, 62%); min-height: 5px; border-radius: 3px 3px 0 0; position: relative; transition: height .4s var(--curva);
  background: repeating-linear-gradient(0deg, #DFE8FB 0 4px, transparent 4px 8px); }
.gb-barra::before { content: ''; position: absolute; inset: 0 0 auto; height: 5px; border-radius: 2px; background: #8FAEEE; }
.gb-coluna[data-on] .gb-barra { background: repeating-linear-gradient(0deg, #9DB9F2 0 4px, transparent 4px 8px); }
.gb-coluna[data-on] .gb-barra::before { background: var(--azul); }
.gb-rotulos { display: flex; margin: 8px 0 0 40px; font-size: 12.5px; color: var(--texto-3); }
.gb-rotulos span { flex: 1; min-width: 0; text-align: center; white-space: nowrap; }
.gb-rotulos [data-on] { color: var(--texto); font-weight: 500; }
.gb-dica { position: absolute; top: 0; z-index: 5; background: ${T.night[800]}; color: #fff; border-radius: 10px; padding: 9px 12px; font-size: 12.5px; line-height: 1.5; pointer-events: none; width: max-content; max-width: 220px; box-shadow: ${T.shadow.lg}; }
.gb-dica div { display: flex; justify-content: space-between; gap: 18px; color: ${T.night.texto}; } .gb-dica div b { color: #fff; font-weight: 500; }
.gb-so-leitor { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.gh { display: grid; grid-template-columns: max-content minmax(60px,1fr) max-content; align-items: center; gap: 14px; font-size: 13.5px; margin: 0; padding: 0; list-style: none; }
.gh li { display: contents; } .gh .trilho { height: 8px; border-radius: 99px; background: var(--apagado); overflow: hidden; } .gh .trilho span { display: block; height: 100%; border-radius: 99px; }
.gh .n { text-align: right; font-weight: 500; font-variant-numeric: tabular-nums; } .gh .n small { font-size: 12.5px; font-weight: 400; color: var(--texto-3); margin-left: 6px; }
.gh .nome { display: flex; align-items: center; gap: 8px; max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (max-width: 760px) { .gb-area { margin-left: 32px; } .gb-rotulos { margin-left: 32px; font-size: 11.5px; } .gb[data-muitas] .gb-rotulos span:nth-child(even) { visibility: hidden; } .gh .nome { max-width: 130px; } }
@media print { .gb-barra, .gb-barra::before { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
`

/** Passo redondo da escala: 1, 2 ou 5 vezes uma potência de 10, com até 5 linhas. */
export function escala(max: number, linhas = 5): number[] {
  const bruto = Math.max(1, max) / linhas, pot = 10 ** Math.floor(Math.log10(bruto))
  const passo = Math.max(1, [1, 2, 2.5, 5, 10].map(x => x * pot).find(x => x >= bruto && Number.isInteger(x)) || pot * 10)
  return Array.from({ length: Math.ceil(Math.max(1, max) / passo) }, (_, i) => (i + 1) * passo)
}

/** Colunas listradas. `titulo` descreve o gráfico para leitor de tela; `destaque` fica em azul forte sem interação. */
export function Colunas({ itens, titulo, altura = 220, sufixo = '', destaque, onAtivo }: {
  itens: ItemBarra[]
  titulo: string
  altura?: number
  sufixo?: string
  destaque?: number
  onAtivo?: (i: number | null) => void
}) {
  const [ativo, setAtivo] = useState<number | null>(null)
  const marcas = escala(Math.max(...itens.map(i => i.valor), 0), altura < 180 ? 3 : 5), topo = marcas[marcas.length - 1]
  const mudar = (i: number | null) => { setAtivo(i); onAtivo?.(i) }
  const aceso = ativo ?? destaque
  const it = ativo === null ? null : itens[ativo]
  const teclas = (e: React.KeyboardEvent) => {
    const passo = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!passo) return
    e.preventDefault()
    mudar(Math.max(0, Math.min(itens.length - 1, ativo === null ? (passo > 0 ? 0 : itens.length - 1) : ativo + passo)))
  }
  return (
    <div className="gb" data-muitas={itens.length > 9 || undefined} tabIndex={0} role="group" aria-label={`${titulo}. Use as setas para ver cada valor.`}
      onMouseLeave={() => mudar(null)} onBlur={() => mudar(null)} onKeyDown={teclas}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div aria-hidden>
        <div className="gb-area" style={{ height: altura }}>
          {marcas.map(v => <div key={v} className="gb-linha" style={{ bottom: `${(v / topo) * 100}%` }}><span>{nf(v)}{sufixo}</span></div>)}
          <div className="gb-linha base" style={{ bottom: 0 }} />
          <div className="gb-colunas">
            {itens.map((x, i) => (
              <div key={x.rotulo + i} className="gb-coluna" data-on={i === aceso || undefined} onMouseEnter={() => mudar(i)}>
                {x.valor > 0 && <div className="gb-barra" style={{ height: `${(x.valor / topo) * 100}%` }} />}
              </div>
            ))}
          </div>
          {it && !it.futuro && (
            <div className="gb-dica" style={ativo! < itens.length / 2 ? { left: `calc(${((ativo! + 1) / itens.length) * 100}% + 4px)` } : { right: `calc(${((itens.length - ativo!) / itens.length) * 100}% + 4px)` }}>
              {it.dica || `${it.rotulo}: ${nf(it.valor)}${sufixo}`}
              {it.detalhe?.map(([n, v]) => <div key={n}><span>{n}</span><b>{typeof v === 'number' ? nf(v) : v}</b></div>)}
            </div>
          )}
        </div>
        <div className="gb-rotulos">{itens.map((x, i) => <span key={x.rotulo + i} data-on={i === aceso || undefined}>{x.rotulo}</span>)}</div>
      </div>
      <div className="gb-so-leitor" aria-live="off"><table><caption>{titulo}</caption><tbody>
        {itens.filter(x => !x.futuro).map((x, i) => <tr key={x.rotulo + i}><th scope="row">{x.rotulo}</th><td>{x.dica || `${nf(x.valor)}${sufixo}`}{x.detalhe?.map(([n, v]) => `, ${n} ${v}`).join('')}</td></tr>)}
      </tbody></table></div>
    </div>
  )
}

/** Barras horizontais com nome à esquerda e valor à direita. `ponto` marca situação (ex.: cor da triagem), sempre com o nome. */
export function Linhas({ itens }: { itens: { rotulo: string; valor: number; apoio?: string; ponto?: string }[] }) {
  const max = Math.max(1, ...itens.map(i => i.valor))
  return (
    <><style dangerouslySetInnerHTML={{ __html: CSS }} /><ul className="gh">
      {itens.map(i => (
        <li key={i.rotulo}>
          <span className="nome" title={i.rotulo}>{i.ponto && <span aria-hidden style={{ width: 6, height: 6, borderRadius: '50%', background: i.ponto, flexShrink: 0 }} />}{i.rotulo}</span>
          <span className="trilho" aria-hidden><span style={{ width: `${(i.valor / max) * 100}%`, background: 'var(--azul)' }} /></span>
          <span className="n">{nf(i.valor)}{i.apoio && <small>{i.apoio}</small>}</span>
        </li>
      ))}
    </ul></>
  )
}
