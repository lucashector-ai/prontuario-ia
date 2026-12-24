'use client'
/** Grade de horas do dia e da semana: horários, bloqueios e a linha de agora. */
import { memo, useEffect, useRef } from 'react'
import { Ban, CheckCircle2, Gift, MessageCircle, TriangleAlert, Video } from '@/components/icones'
import type { RiscoFalta } from '@/lib/agenda/riscoFalta'
import { DIAS_SEMANA_CURTOS } from '@/components/confirmacoes/modelos'
import {
  bloqueiosDoDia, calcularColunas, chaveTipo, ehDiaInteiro, fimDe, fmtHora, mesmoDia, nomeCurto, nomeDe, sinalDeConfirmacao, STATUS, TIPOS,
  type NaColuna, type Prof, type Visao,
} from './comum'

const HORA_PX = 72
const PX = HORA_PX / 60
const COR_SINAL = { ok: 'var(--ok-ponto)', atencao: 'var(--atencao-ponto)', erro: 'var(--erro-ponto)' }

export function Grade({ dias, visao, ags, bloqueios, riscos, profs, agora, selecionado, aniversariantes, onDia, onNovo, onAbrir, onRemoverBloqueio }: {
  dias: Date[]
  visao: Visao
  ags: any[]
  bloqueios: any[]
  riscos: Map<string, RiscoFalta>
  /** Mais de um profissional visível: o horário diz de quem é. Vazio quando não precisa. */
  profs: Prof[]
  agora: Date | null
  selecionado: string | null
  aniversariantes: (d: Date) => string[]
  onDia: (d: Date) => void
  onNovo: (d: Date) => void
  onAbrir: (ag: any) => void
  onRemoverBloqueio: (b: any) => void
}) {
  const doDia = dias.map(d => ags.filter(a => mesmoDia(new Date(a.data_hora), d)))
  // 7h às 21h, esticando se houver consulta fora desse horário
  const horaIni = Math.min(7, ...doDia.flat().map(a => new Date(a.data_hora).getHours()))
  const horaFim = Math.max(21, ...doDia.flat().map(a => { const i = new Date(a.data_hora), f = fimDe(a); return mesmoDia(i, f) ? Math.ceil(f.getHours() + f.getMinutes() / 60) : 24 }))
  const altura = (horaFim - horaIni) * HORA_PX
  const y = (d: Date) => ((d.getHours() - horaIni) * 60 + d.getMinutes()) * PX
  const yAgora = agora ? y(agora) : -1

  // Abre nas 8h. Se agora já passou do fim da área visível, desce até a linha de agora.
  const rolo = useRef<HTMLDivElement>(null)
  const temAgora = !!agora
  useEffect(() => {
    const el = rolo.current
    if (!el || !temAgora) return
    const inicio = (8 - horaIni) * HORA_PX - 4
    const hojeVisivel = dias.some(d => mesmoDia(d, new Date()))
    el.scrollTop = hojeVisivel && yAgora > inicio + el.clientHeight - 90 ? yAgora - el.clientHeight / 2 : inicio
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visao, temAgora, horaIni])

  return (
    <section className="ag-grade" aria-label="Horários" data-visao={visao}>
      <div className="ag-cab">
        <span className="ag-col-hora" />
        {dias.map((d, i) => {
          const hoje = !!agora && mesmoDia(d, agora), niver = aniversariantes(d)
          const fechado = fechadoNoDia(bloqueiosDoDia(bloqueios, d), profs)
          const n = doDia[i].filter(a => a.status !== 'cancelado').length
          const rotulo = `${d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}, ${n} ${n === 1 ? 'consulta' : 'consultas'}`
          return (
            <button key={d.toDateString()} type="button" data-hoje={hoje || undefined} onClick={() => onDia(d)} aria-label={`Ver ${rotulo}`} aria-current={hoje ? 'date' : undefined}>
              <span className="dia"><span>{DIAS_SEMANA_CURTOS[d.getDay()]}</span><b>{d.getDate()}</b>
                {niver.length > 0 && <span className="niver" title={`Aniversário: ${niver.join(', ')}`}><Gift size={15} aria-label={`Aniversário de ${niver.join(', ')}`} /></span>}
              </span>
              <span className="conta">{fechado ? fechado.motivo || 'Fechado' : visao === 'dia' ? `${n} ${n === 1 ? 'consulta' : 'consultas'}` : n || ''}</span>
            </button>
          )
        })}
      </div>
      <div className="ag-rolo" ref={rolo}>
        <div className="ag-corpo" style={{ height: altura }}>
          <div className="ag-col-hora">
            {Array.from({ length: horaFim - horaIni }, (_, i) => <span key={i} style={{ top: i * HORA_PX }}>{String(horaIni + i).padStart(2, '0')}:00</span>)}
          </div>
          {dias.map((d, i) => {
            const hoje = !!agora && mesmoDia(d, agora), blqs = bloqueiosDoDia(bloqueios, d)
            return (
              <div key={d.toDateString()} className="ag-coluna" data-fechado={!!fechadoNoDia(blqs, profs) || undefined}>
                <Fatias dia={d.getTime()} horaIni={horaIni} horaFim={horaFim} onNovo={onNovo} />
                {blqs.map(b => {
                  const inteiro = ehDiaInteiro(b)
                  const topo = inteiro ? 0 : Math.max(0, y(new Date(b.data_inicio))), fim = inteiro ? altura : Math.min(altura, y(new Date(b.data_fim)))
                  if (fim <= topo) return null
                  const texto = b.motivo || 'Bloqueado'
                  const quem = (visao === 'dia' || inteiro) && profs.length > 1 && b.medico_id ? nomeCurto(profs.find(p => p.id === b.medico_id)?.nome || '') : ''
                  return (
                    <button key={b.id} type="button" className="ag-bloqueio" style={{ top: topo, height: fim - topo }} onClick={() => onRemoverBloqueio(b)}
                      title="Clique para remover o bloqueio" aria-label={`Bloqueio: ${texto}, ${inteiro ? 'dia inteiro' : `${fmtHora(new Date(b.data_inicio))} a ${fmtHora(new Date(b.data_fim))}`}. Remover`}>
                      <Ban size={14} aria-hidden /><span>{quem ? `${texto}, ${quem}` : texto}</span>
                    </button>
                  )
                })}
                {hoje && yAgora >= 0 && yAgora <= altura && <div className="ag-agora" style={{ top: yAgora }} aria-hidden />}
                {calcularColunas(doDia[i]).map(it => (
                  <Horario key={it.ag.id} it={it} topo={y(new Date(it.ag.data_hora))} agora={agora} risco={riscos.get(it.ag.id)} ativo={selecionado === it.ag.id}
                    prof={profs.length > 1 ? profs.find(p => p.id === it.ag.medico_id) : undefined} comNome={visao === 'dia'} onAbrir={onAbrir} />
                ))}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/** Bloqueio que fecha o dia: só quando ninguém da tela atende. */
function fechadoNoDia(blqs: any[], profs: Prof[]) {
  const inteiros = blqs.filter(ehDiaInteiro)
  return inteiros.length && (inteiros.some(b => !b.medico_id) || profs.every(p => inteiros.some(b => b.medico_id === p.id))) ? inteiros[0] : null
}

/** Fatias de 15 minutos: clicar marca naquele horário. */
const Fatias = memo(function Fatias({ dia, horaIni, horaFim, onNovo }: { dia: number; horaIni: number; horaFim: number; onNovo: (d: Date) => void }) {
  return (
    <>
      {Array.from({ length: (horaFim - horaIni) * 4 }, (_, i) => {
        const h = horaIni + Math.floor(i / 4), m = (i % 4) * 15
        return <div key={i} className="ag-fatia" data-h={`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`} style={{ height: HORA_PX / 4 }} onClick={() => { const d = new Date(dia); d.setHours(h, m, 0, 0); onNovo(d) }} />
      })}
    </>
  )
}, (a, b) => a.dia === b.dia && a.horaIni === b.horaIni && a.horaFim === b.horaFim)

function Horario({ it, topo, agora, risco, ativo, prof, comNome, onAbrir }: { it: NaColuna; topo: number; agora: Date | null; risco?: RiscoFalta; ativo: boolean; prof?: Prof; comNome: boolean; onAbrir: (ag: any) => void }) {
  const { ag, l, L } = it
  const ini = new Date(ag.data_hora), fim = fimDe(ag), t = TIPOS[chaveTipo(ag)]
  const h = Math.max(17, (it.fim - it.ini) * PX - 3), curto = h < 32
  const cancelado = ag.status === 'cancelado'
  const passou = !cancelado && (ag.status === 'realizado' || ag.status === 'faltou' || (!!agora && fim < agora))
  const sinal = sinalDeConfirmacao(ag, agora)
  const riscoAlto = risco?.nivel === 'alto' && sinal?.tom !== 'ok' && sinal?.tom !== 'erro'
  const nome = nomeDe(ag), hora = `${fmtHora(ini)} a ${fmtHora(fim)}`
  const rotulo = [nome, hora, t.label, (STATUS[ag.status] || STATUS.agendado).label, prof?.nome, sinal?.texto, riscoAlto && `Risco alto de falta: ${risco!.motivos.join('; ')}`, ag.pre_consulta_enviada && 'Pré-atendimento enviado'].filter(Boolean).join(', ')
  return (
    <button type="button" className="ag-horario" data-curto={curto || undefined} data-passou={passou || undefined} data-cancelado={cancelado || undefined} data-ativo={ativo || undefined}
      aria-label={rotulo} title={rotulo.replace(/, /g, '\n')} onClick={() => onAbrir(ag)}
      style={{ top: topo + 1, height: h, left: `calc(${(l / L) * 100}% + 4px)`, width: `calc(${100 / L}% - ${L > 1 ? 6 : 8}px)`, ['--f' as any]: t.fundo, ['--t' as any]: t.texto }}>
      <span className="nome">{nome}</span>
      <span className="linha">
        {prof && <i style={{ background: prof.cor }} />}
        <span className="hora">{curto ? fmtHora(ini) : hora}{prof && comNome ? `, ${nomeCurto(prof.nome)}` : ''}</span>
        <span className="sinais">
          {ag.meet_link && <Video size={13} aria-hidden />}
          {ag.pre_consulta_enviada && <MessageCircle size={13} aria-hidden />}
          {riscoAlto && <TriangleAlert size={13} color="var(--erro)" aria-hidden />}
          {sinal && !passou && (sinal.tom === 'ok' ? <CheckCircle2 size={13} color="var(--ok)" aria-hidden /> : <b style={{ background: COR_SINAL[sinal.tom] }} />)}
        </span>
      </span>
    </button>
  )
}

export const CSS_GRADE = `
.ag-grade { flex: 1; min-height: 0; min-width: 0; display: flex; flex-direction: column; background: var(--branco); border: 1px solid var(--border-default); border-radius: 16px; overflow: hidden; }
.ag-cab { display: flex; height: 48px; flex: none; border-bottom: 1px solid var(--linha); }
.ag-cab > button { flex: 1 1 0; min-width: 0; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 0 12px; border: 0; border-left: 1px solid var(--linha); background: none; font: inherit; color: var(--texto-2); cursor: pointer; transition: background-color .2s; }
.ag-cab > button:hover { background: var(--passar); } .ag-cab > button:focus-visible { outline-offset: -2px; }
.ag-cab .dia { display: flex; align-items: baseline; gap: 6px; font-size: 13px; } .ag-cab .dia b { font-size: 16px; font-weight: 600; color: var(--texto); font-variant-numeric: tabular-nums; }
.ag-cab .niver { align-self: center; display: inline-flex; color: var(--icone); }
.ag-cab [data-hoje] .dia, .ag-cab [data-hoje] .dia b { color: var(--azul-texto); }
.ag-cab .conta { font-size: 12.5px; color: var(--texto-3); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ag-rolo { flex: 1; min-height: 0; overflow-y: auto; scrollbar-gutter: auto; }
.ag-corpo { display: flex; position: relative; margin: 10px 0; }
.ag-col-hora { width: 56px; flex: none; position: relative; }
.ag-col-hora > span { position: absolute; right: 10px; transform: translateY(-50%); font-size: 12px; color: var(--texto-3); font-variant-numeric: tabular-nums; }
.ag-coluna { flex: 1 1 0; min-width: 0; position: relative; border-left: 1px solid var(--linha); background-image: repeating-linear-gradient(to bottom, var(--linha) 0 1px, transparent 1px ${HORA_PX}px); }
.ag-coluna[data-fechado] { background-color: rgba(20,30,50,.02); }
.ag-fatia { cursor: pointer; } .ag-fatia:hover { background: var(--azul-suave); }
.ag-fatia:hover::after { content: "Marcar às " attr(data-h); display: block; padding: 0 8px; font-size: 12px; line-height: ${HORA_PX / 4}px; color: var(--azul-texto); white-space: nowrap; overflow: hidden; }
.ag-bloqueio { position: absolute; left: 0; right: 0; z-index: 2; border: 0; padding: 6px 10px; display: flex; align-items: flex-start; gap: 6px; overflow: hidden; background: #F3F4F6; color: var(--texto-2); font: inherit; font-size: 12.5px; text-align: left; cursor: pointer; }
.ag-bloqueio:hover { background: #ECEEF1; } .ag-bloqueio svg { margin-top: 1px; color: var(--icone); } .ag-bloqueio span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ag-bloqueio:focus-visible { outline-offset: -2px; }
.ag-agora { position: absolute; left: -1px; right: 0; height: 1px; background: var(--erro-ponto); z-index: 5; pointer-events: none; }
.ag-agora::before { content: ""; position: absolute; left: -4px; top: -4px; width: 9px; height: 9px; border-radius: 50%; background: var(--erro-ponto); }
.ag-horario { position: absolute; z-index: 3; box-sizing: border-box; border: 0; border-radius: 6px; padding: 4px 8px; display: flex; flex-direction: column; overflow: hidden; text-align: left; font: inherit; line-height: 1.3; cursor: pointer; background: var(--f); color: var(--t); transition: box-shadow .2s; }
.ag-horario:hover { box-shadow: 0 0 0 1px var(--contorno-forte); z-index: 6; } .ag-horario:focus-visible { outline-offset: 0; z-index: 7; }
.ag-horario .nome { font-size: 12.5px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: none; max-width: 100%; }
.ag-horario .linha { display: flex; align-items: center; gap: 5px; min-width: 0; font-size: 12px; font-variant-numeric: tabular-nums; }
.ag-horario .linha i { width: 6px; height: 6px; border-radius: 50%; flex: none; } .ag-horario .hora { flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ag-horario .sinais { display: inline-flex; align-items: center; gap: 4px; flex: none; } .ag-horario .sinais b { width: 7px; height: 7px; border-radius: 50%; margin: 0 3px; }
.ag-horario[data-curto] { flex-direction: row; align-items: center; gap: 6px; padding: 0 8px; } .ag-horario[data-curto] .nome { flex: 1 1 auto; min-width: 0; order: 0; font-size: 12px; } .ag-horario[data-curto] .linha { flex: none; }
.ag-horario[data-passou] { background: color-mix(in srgb, var(--f) 45%, #fff); color: var(--texto-2); }
.ag-horario[data-cancelado] { background: #fff; color: var(--texto-3); box-shadow: inset 0 0 0 1px var(--contorno); } .ag-horario[data-cancelado] .nome { text-decoration: line-through; }
.ag-horario[data-ativo] { box-shadow: 0 0 0 2px var(--azul); z-index: 8; }
@media (max-width: 767px) { .ag-cab { height: 44px; } .ag-col-hora { width: 50px; } .ag-horario .nome { font-size: 13px; } }
`
