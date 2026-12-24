'use client'
/** Mês: até três horários por dia. Clicar no dia abre a visão do dia. */
import { DIAS_SEMANA_CURTOS } from '@/components/confirmacoes/modelos'
import { chaveTipo, DIAS_ESPERA, fmtHora, gradeDoMes, mesmoDia, nomeDe, TIPOS } from './comum'

export function Mes({ mes, ags, agora, selecionado, onDia, onAbrir }: { mes: Date; ags: any[]; agora: Date | null; selecionado: string | null; onDia: (d: Date) => void; onAbrir: (ag: any) => void }) {
  return (
    <section className="ag-mes" aria-label="Mês">
      <div className="cab">{DIAS_ESPERA.map(d => <span key={d}>{DIAS_SEMANA_CURTOS[d]}</span>)}</div>
      <div className="dias">
        {gradeDoMes(mes).map(d => {
          const doDia = ags.filter(a => mesmoDia(new Date(a.data_hora), d)).sort((a, b) => a.data_hora.localeCompare(b.data_hora))
          const hoje = !!agora && mesmoDia(d, agora)
          return (
            <div key={d.toDateString()} className="dia" data-fora={d.getMonth() !== mes.getMonth() || undefined} onClick={() => onDia(d)}>
              <button type="button" className="num" data-hoje={hoje || undefined} aria-current={hoje ? 'date' : undefined}
                aria-label={`Abrir ${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}, ${doDia.length} ${doDia.length === 1 ? 'horário' : 'horários'}`}>{d.getDate()}</button>
              {doDia.slice(0, 3).map(ag => (
                <button key={ag.id} type="button" className="item" data-ativo={selecionado === ag.id || undefined} data-cancelado={ag.status === 'cancelado' || undefined}
                  aria-label={`${nomeDe(ag)}, ${fmtHora(new Date(ag.data_hora))}, ${TIPOS[chaveTipo(ag)].label}`} onClick={e => { e.stopPropagation(); onAbrir(ag) }}>
                  <i style={{ background: TIPOS[chaveTipo(ag)].marca }} /><span className="h">{fmtHora(new Date(ag.data_hora))}</span><span className="n">{nomeDe(ag)}</span>
                </button>
              ))}
              {doDia.length > 3 && <span className="mais">Mais {doDia.length - 3}</span>}
            </div>
          )
        })}
      </div>
    </section>
  )
}

export const CSS_MES = `
.ag-mes { flex: 1; min-height: 0; min-width: 0; overflow: auto; background: #fff; border: 1px solid var(--border-default); border-radius: 16px; display: flex; flex-direction: column; }
.ag-mes .cab { display: grid; grid-template-columns: repeat(7, minmax(0,1fr)); position: sticky; top: 0; z-index: 1; background: #fff; border-bottom: 1px solid var(--linha); flex: none; }
.ag-mes .cab span { padding: 10px 12px; font-size: 13px; color: var(--texto-2); }
.ag-mes .dias { flex: 1; display: grid; grid-template-columns: repeat(7, minmax(0,1fr)); grid-auto-rows: minmax(112px, 1fr); }
.ag-mes .dia { min-width: 0; padding: 8px 4px; display: flex; flex-direction: column; gap: 2px; cursor: pointer; border-bottom: 1px solid var(--linha); border-left: 1px solid var(--linha); transition: background-color .2s; }
.ag-mes .dia:nth-child(7n+1) { border-left: 0; } .ag-mes .dia:hover { background: var(--passar); }
.ag-mes button { border: 0; background: none; font: inherit; cursor: pointer; padding: 0; }
.ag-mes .num { align-self: flex-start; min-width: 26px; height: 26px; padding: 0 6px; margin-bottom: 2px; border-radius: 8px; font-size: 13px; font-weight: 500; color: var(--texto); font-variant-numeric: tabular-nums; text-align: left; }
.ag-mes [data-fora] { background: rgba(20,30,50,.02); } .ag-mes [data-fora] .num { color: var(--texto-3); font-weight: 400; }
.ag-mes .num[data-hoje] { background: var(--azul); color: #fff; text-align: center; }
.ag-mes .item { display: flex; align-items: center; gap: 5px; width: 100%; min-width: 0; height: 22px; padding: 0 4px; border-radius: 6px; font-size: 12px; color: var(--texto); text-align: left; }
.ag-mes .item:hover { background: var(--apagado); } .ag-mes .item[data-ativo] { box-shadow: 0 0 0 2px var(--azul); }
.ag-mes .item i { width: 8px; height: 8px; border-radius: 3px; flex: none; } .ag-mes .item .h { color: var(--texto-3); font-variant-numeric: tabular-nums; } .ag-mes .item .n { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ag-mes .item[data-cancelado] .n { text-decoration: line-through; color: var(--texto-3); }
.ag-mes .mais { padding: 0 6px; font-size: 12px; font-weight: 500; color: var(--azul-texto); }
`
