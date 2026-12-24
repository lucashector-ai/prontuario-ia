'use client'
/** Coluna de apoio: calendário do mês e filtros. No celular e em telas menores abre em gaveta. */
import { Check, ChevronLeft, ChevronRight } from '@/components/icones'
import { Button, Card, Checkbox, Field, IconButton, SearchInput, Select } from '@/components/ui'
import { DIAS_SEMANA_CURTOS } from '@/components/confirmacoes/modelos'
import { fmtMesAno, gradeDoMes, mesmoDia, STATUS, TIPOS, type Prof, type TipoKey } from './comum'

export type Filtros = { paciente: string; status: string; tiposOff: string[]; profsOff: string[] }
export const FILTROS_VAZIOS: Filtros = { paciente: '', status: 'todos', tiposOff: [], profsOff: [] }
export const contarFiltros = (f: Filtros) => (f.status !== 'todos' ? 1 : 0) + (f.tiposOff.length ? 1 : 0) + (f.paciente ? 1 : 0) + (f.profsOff.length ? 1 : 0)
const alternar = (l: string[], v: string) => (l.includes(v) ? l.filter(x => x !== v) : [...l, v])

export function MiniCalendario({ mes, onMes, dia, semana, agora, comConsulta, onDia }: {
  mes: Date; onMes: (dir: number) => void; dia: Date; semana: Date[]; agora: Date | null; comConsulta: Set<string>; onDia: (d: Date) => void
}) {
  const naSemana = new Set(semana.map(d => d.toDateString()))
  return (
    <div className="ag-cal">
      <div className="topo">
        <h2 aria-live="polite">{fmtMesAno(mes)}</h2>
        <IconButton icon={ChevronLeft} size={30} onClick={() => onMes(-1)} aria-label="Mês anterior" />
        <IconButton icon={ChevronRight} size={30} onClick={() => onMes(1)} aria-label="Próximo mês" />
      </div>
      <div className="grade">
        {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((l, i) => <span key={i} aria-hidden>{l}</span>)}
        {gradeDoMes(mes).map(d => {
          const tem = comConsulta.has(d.toDateString()), hoje = !!agora && mesmoDia(d, agora), sel = mesmoDia(d, dia)
          return (
            <button key={d.toDateString()} type="button" onClick={() => onDia(d)} data-fora={d.getMonth() !== mes.getMonth() || undefined} data-hoje={hoje || undefined}
              data-semana={naSemana.has(d.toDateString()) || undefined} aria-pressed={sel} aria-current={hoje ? 'date' : undefined}
              aria-label={d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }) + (tem ? ', com consultas' : '')}>
              {d.getDate()}{tem && <i />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function PainelFiltros({ f, onF, profs, contar, fds, onFds }: { f: Filtros; onF: (f: Filtros) => void; profs: Prof[]; contar: (id: string) => number; fds?: boolean; onFds?: (v: boolean) => void }) {
  const n = contarFiltros(f)
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', minHeight: 30 }}>
        <h2 className="ag-h2" style={{ flex: 1 }}>Filtros</h2>
        {n > 0 && <Button variant="ghost" size="sm" onClick={() => onF(FILTROS_VAZIOS)}>Limpar</Button>}
      </div>
      <SearchInput value={f.paciente} onChange={v => onF({ ...f, paciente: v })} placeholder="Buscar paciente na agenda" />
      {profs.length > 1 && (
        <div role="group" aria-label="Profissionais">
          <div className="ag-rotulo">Profissionais</div>
          {profs.map(p => <Opcao key={p.id} on={!f.profsOff.includes(p.id)} cor={p.cor} redondo texto={p.nome} n={contar(p.id)} onClick={() => onF({ ...f, profsOff: alternar(f.profsOff, p.id) })} />)}
        </div>
      )}
      <div role="group" aria-label="Tipos">
        <div className="ag-rotulo">Tipos</div>
        {(Object.keys(TIPOS) as TipoKey[]).map(k => <Opcao key={k} on={!f.tiposOff.includes(k)} cor={TIPOS[k].marca} texto={TIPOS[k].label} onClick={() => onF({ ...f, tiposOff: alternar(f.tiposOff, k) })} />)}
      </div>
      <Field label="Situação">
        <Select aria-label="Situação" value={f.status} onChange={e => onF({ ...f, status: e.target.value })}>
          <option value="todos">Todas</option>
          {Object.entries(STATUS).map(([v, s]) => <option key={v} value={v}>{s.label}</option>)}
        </Select>
      </Field>
      {onFds && <Checkbox checked={!!fds} onChange={onFds} label="Mostrar sábado e domingo" />}
    </div>
  )
}

function Opcao({ on, cor, texto, n, redondo, onClick }: { on: boolean; cor: string; texto: string; n?: number; redondo?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="ag-opcao" role="checkbox" aria-checked={on} onClick={onClick}>
      <i style={{ background: cor, borderRadius: redondo ? '50%' : 3 }} /><span className="t">{texto}</span>
      {n ? <span className="n">{n}</span> : null}
      <span className="v">{on && <Check size={15} aria-hidden />}</span>
    </button>
  )
}

/** Semana em uma faixa, no celular: troca de dia com um toque. */
export function FaixaDaSemana({ dias, dia, agora, comConsulta, onDia }: { dias: Date[]; dia: Date; agora: Date | null; comConsulta: Set<string>; onDia: (d: Date) => void }) {
  return (
    <div className="ag-faixa" role="group" aria-label="Dias da semana">
      {dias.map(d => (
        <button key={d.toDateString()} type="button" aria-pressed={mesmoDia(d, dia)} data-hoje={(!!agora && mesmoDia(d, agora)) || undefined} onClick={() => onDia(d)}
          aria-label={d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) + (comConsulta.has(d.toDateString()) ? ', com consultas' : '')}>
          <span>{DIAS_SEMANA_CURTOS[d.getDay()]}</span><b>{d.getDate()}</b><i data-tem={comConsulta.has(d.toDateString()) || undefined} />
        </button>
      ))}
    </div>
  )
}

export function ColunaDeApoio({ calendario, filtros }: { calendario: React.ReactNode; filtros: React.ReactNode }) {
  return <><Card padding="12px 16px 16px">{calendario}</Card><Card>{filtros}</Card></>
}

export const CSS_LATERAL = `
.ag-h2 { margin: 0; font-size: 15px; font-weight: 600; letter-spacing: -.01em; }
.ag-rotulo { font-size: 12.5px; color: var(--texto-3); padding-bottom: 4px; }
.ag-opcao { display: flex; align-items: center; gap: 10px; width: calc(100% + 16px); min-height: 34px; margin: 0 -8px; padding: 0 8px; border: 0; border-radius: 8px; background: none; font: inherit; color: var(--texto); text-align: left; cursor: pointer; }
.ag-opcao:hover { background: var(--apagado); } .ag-opcao i { width: 10px; height: 10px; flex: none; } .ag-opcao .t { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ag-opcao[aria-checked="false"] { color: var(--texto-3); } .ag-opcao[aria-checked="false"] i { opacity: .35; }
.ag-opcao .n { font-size: 12.5px; color: var(--texto-3); font-variant-numeric: tabular-nums; } .ag-opcao .v { width: 15px; display: inline-flex; color: var(--azul); }
.ag-cal .topo { display: flex; align-items: center; gap: 2px; margin-bottom: 6px; } .ag-cal h2 { margin: 0 0 0 4px; flex: 1; font-size: 15px; font-weight: 600; letter-spacing: -.01em; }
.ag-cal .grade { display: grid; grid-template-columns: repeat(7, minmax(0,1fr)); row-gap: 2px; } .ag-cal .grade > span { height: 26px; display: grid; place-items: center; font-size: 12px; color: var(--texto-3); }
.ag-cal .grade button { position: relative; height: 32px; border: 0; border-radius: 8px; padding: 0; background: none; font: inherit; font-size: 13px; color: var(--texto); font-variant-numeric: tabular-nums; cursor: pointer; }
.ag-cal .grade button:hover { background: var(--apagado); } .ag-cal .grade button[data-fora] { color: var(--texto-3); } .ag-cal .grade button[data-semana] { background: var(--azul-suave); border-radius: 0; }
.ag-cal .grade button[data-semana]:nth-child(7n+1) { border-radius: 8px 0 0 8px; } .ag-cal .grade button[data-semana]:nth-child(7n) { border-radius: 0 8px 8px 0; }
.ag-cal .grade button[data-hoje] { color: var(--azul-texto); font-weight: 600; } .ag-cal .grade button[aria-pressed="true"] { background: var(--azul); color: #fff; font-weight: 600; border-radius: 8px; }
.ag-cal .grade i { position: absolute; left: 50%; bottom: 4px; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: #B8B8BE; } .ag-cal .grade button[aria-pressed="true"] i { background: #fff; }
.ag-faixa { display: grid; grid-template-columns: repeat(7, minmax(0,1fr)); gap: 4px; }
.ag-faixa button { display: flex; flex-direction: column; align-items: center; gap: 1px; height: 56px; padding: 6px 0 0; border: 1px solid transparent; border-radius: 10px; background: none; font: inherit; color: var(--texto-2); cursor: pointer; }
.ag-faixa span { font-size: 12px; } .ag-faixa b { font-size: 16px; font-weight: 600; color: var(--texto); font-variant-numeric: tabular-nums; } .ag-faixa i { width: 4px; height: 4px; border-radius: 50%; } .ag-faixa i[data-tem] { background: #B8B8BE; }
.ag-faixa [data-hoje] b, .ag-faixa [data-hoje] span { color: var(--azul-texto); } .ag-faixa [aria-pressed="true"] { background: #fff; border-color: var(--contorno-forte); }
@media (max-width: 767px) { .ag-cal .grade button, .ag-opcao { height: 40px; } }
`
