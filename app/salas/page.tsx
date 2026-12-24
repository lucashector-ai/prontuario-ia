'use client'
/**
 * Salas do dia: uma coluna para cada sala e equipamento (agendamentos e manutenções).
 * Para a recepção encaixar e a enfermagem preparar salas e equipamentos.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, DoorOpen, Settings2 } from '@/components/icones'
import { usePageHeader } from '@/components/shell/header-context'
import { AcoesDoCabecalho, Button, Card, EmptyState, IconButton } from '@/components/ui'
import { ehDemo, comDemo } from '@/lib/demo'

type Reserva = { id: string; consultorio_id: string | null; equipamento_id: string | null; inicio: string; fim: string; motivo: string; observacao: string | null
  agendamento: { id: string; status: string; motivo: string | null; paciente: { nome: string } | null; medico: { nome: string } | null } | null }
type Dados = { salas: { id: string; nome: string; tipo: string; descricao_local: string | null; ativo: boolean }[]; equipamentos: { id: string; nome: string; consultorio_id: string | null; ativo: boolean }[]; reservas: Reserva[] }

const INICIO = 7, FIM = 21
const diaSP = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const horaDe = (iso: string) => { const d = new Date(iso); return Number(d.toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' })) % 24 + d.getMinutes() / 60 }
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })

function demoDados(dia: string): Dados {
  const em = (h: number, m = 0) => new Date(`${dia}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00-03:00`).toISOString()
  const ag = (nome: string, medico: string, motivo: string) => ({ id: 'x', status: 'agendado', motivo, paciente: { nome }, medico: { nome: medico } })
  return {
    salas: [
      { id: 'c1', nome: 'Consultório 1', tipo: 'consultorio', descricao_local: '1º andar', ativo: true },
      { id: 'c2', nome: 'Consultório 2', tipo: 'consultorio', descricao_local: '1º andar', ativo: true },
      { id: 'c3', nome: 'Sala de procedimentos', tipo: 'procedimentos', descricao_local: '2º andar', ativo: true },
    ],
    equipamentos: [{ id: 'e1', nome: 'Laser CO2', consultorio_id: 'c3', ativo: true }, { id: 'e2', nome: 'Eletrocardiógrafo', consultorio_id: null, ativo: true }],
    reservas: [
      { id: 'r1', consultorio_id: 'c1', equipamento_id: null, inicio: em(8), fim: em(8, 30), motivo: 'agendamento', observacao: null, agendamento: ag('Mariana Costa', 'Dra. Helena Duarte', 'Consulta') },
      { id: 'r2', consultorio_id: 'c1', equipamento_id: null, inicio: em(9), fim: em(9, 30), motivo: 'agendamento', observacao: null, agendamento: ag('Roberto Nogueira', 'Dra. Helena Duarte', 'Retorno') },
      { id: 'r3', consultorio_id: 'c2', equipamento_id: null, inicio: em(10), fim: em(11), motivo: 'agendamento', observacao: null, agendamento: ag('Juliana Ferreira', 'Dr. Marcos Vieira', 'Consulta') },
      { id: 'r4', consultorio_id: 'c3', equipamento_id: null, inicio: em(14), fim: em(14, 40), motivo: 'agendamento', observacao: null, agendamento: ag('Ana Beatriz Moura', 'Dr. Marcos Vieira', 'Laser') },
      { id: 'r5', consultorio_id: null, equipamento_id: 'e1', inicio: em(14), fim: em(14, 40), motivo: 'agendamento', observacao: null, agendamento: ag('Ana Beatriz Moura', 'Dr. Marcos Vieira', 'Laser') },
      { id: 'r6', consultorio_id: null, equipamento_id: 'e2', inicio: em(16), fim: em(18), motivo: 'manutencao', observacao: 'Revisão técnica', agendamento: null },
    ],
  }
}

export default function SalasDoDia() {
  usePageHeader('Salas do dia', 'Quem está em cada sala e equipamento, hora a hora')
  const router = useRouter()
  const [dia, setDia] = useState(diaSP())
  const [d, setD] = useState<Dados | null>(null)
  const [erro, setErro] = useState(false)
  const diaAtual = useRef(dia); diaAtual.current = dia

  const carregar = useCallback(async () => {
    if (ehDemo()) { setD(demoDados(dia)); return }
    try {
      const r = await fetch('/api/salas?dia=' + dia)
      if (!r.ok) throw new Error()
      const dados = await r.json()
      if (diaAtual.current === dia) { setD(dados); setErro(false) }   // a resposta de outro dia chegou tarde
    } catch { if (diaAtual.current === dia) setErro(true) }
  }, [dia])
  useEffect(() => { carregar() }, [carregar])
  useEffect(() => { const t = setInterval(carregar, 60000); return () => clearInterval(t) }, [carregar])

  const andar = (n: number) => { setD(null); setErro(false); const x = new Date(dia + 'T12:00:00'); x.setDate(x.getDate() + n); setDia(x.toLocaleDateString('en-CA')) }
  const linhas = useMemo(() => d ? [
    ...d.salas.filter(s => s.ativo).map(s => ({ id: s.id, nome: s.nome, sub: s.descricao_local, reservas: d.reservas.filter(r => r.consultorio_id === s.id) })),
    ...d.equipamentos.filter(e => e.ativo).map(e => ({ id: e.id, nome: e.nome, sub: e.consultorio_id ? d.salas.find(s => s.id === e.consultorio_id)?.nome || null : 'Muda de sala', reservas: d.reservas.filter(r => r.equipamento_id === e.id) })),
  ] : [], [d])
  const horas = Array.from({ length: FIM - INICIO }, (_, k) => INICIO + k)
  const agora = horaDe(new Date().toISOString())
  const ehHoje = dia === diaSP()
  const abrir = (r: Reserva) => { if (r.agendamento?.id && r.agendamento.id !== 'x') router.push(comDemo('/agenda?ag=' + r.agendamento.id)) }
  const pos = (h: number) => `${((Math.max(INICIO, Math.min(FIM, h)) - INICIO) / (FIM - INICIO)) * 100}%`

  return (
    <div className="c360-pagina salas">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <AcoesDoCabecalho>
        <Button variant="secondary" icon={Settings2} onClick={() => router.push(comDemo('/minha-clinica?aba=salas'))}>Salas e equipamentos</Button>
      </AcoesDoCabecalho>
      <div className="salas-dia">
        <IconButton icon={ChevronLeft} variant="outline" onClick={() => andar(-1)} title="Dia anterior" />
        <IconButton icon={ChevronRight} variant="outline" onClick={() => andar(1)} title="Próximo dia" />
        <h2 aria-live="polite">{new Date(dia + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
        {!ehHoje && <Button variant="ghost" size="sm" onClick={() => { setD(null); setErro(false); setDia(diaSP()) }}>Voltar para hoje</Button>}
        <span className="salas-legenda"><span><i />Consulta</span><span><i data-manutencao />Manutenção</span></span>
      </div>

      {erro && !d ? (
        <Card><EmptyState icon={DoorOpen} titulo="As salas não carregaram" descricao="Confira a internet e tente de novo." acao={<Button variant="secondary" onClick={carregar}>Tentar de novo</Button>} /></Card>
      ) : !d ? <span className="c360-skel" style={{ height: 320, borderRadius: 16 }} />
      : !linhas.length ? (
        <Card><EmptyState icon={DoorOpen} titulo="Nenhuma sala cadastrada" descricao="Cadastre os consultórios em Configurações, Clínica, Recepção, e os equipamentos em Salas e equipamentos." /></Card>
      ) : (
        <>
          <Card padding={0} className="salas-grade">
            <div className="salas-larga" style={{ '--n': linhas.length, '--horas': horas.length } as React.CSSProperties}>
              <div className="topo"><span />{linhas.map(l => <div key={l.id}><b title={l.nome}>{l.nome}</b><span>{l.sub}</span></div>)}</div>
              <div className="corpo">
                <div className="horas" aria-hidden>{horas.map(h => <span key={h} style={{ top: pos(h) }}>{h}h</span>)}</div>
                {linhas.map(l => (
                  <div key={l.id} className="sala" role="group" aria-label={l.nome}>
                    {[...l.reservas].sort((a, b) => a.inicio.localeCompare(b.inicio)).map(r => {
                      const ini = horaDe(r.inicio), fim = Math.max(ini + 0.5, horaDe(r.fim) || 24)
                      return <Reservado key={r.id} r={r} abrir={abrir} curta={fim - ini < 0.65} style={{ top: `calc(${pos(ini)} + 1px)`, height: `calc(${pos(fim)} - ${pos(ini)} - 3px)` }} />
                    })}
                  </div>
                ))}
                {ehHoje && agora >= INICIO && agora <= FIM && <i className="agora" title="Agora" style={{ top: pos(agora) }} />}
              </div>
            </div>
          </Card>
          <div className="salas-lista">
            {linhas.map(l => (
              <Card key={l.id}>
                <h3>{l.nome}{l.sub && <span>{l.sub}</span>}</h3>
                {!l.reservas.length ? <p>Livre o dia todo</p> : [...l.reservas].sort((a, b) => a.inicio.localeCompare(b.inicio)).map(r => <Reservado key={r.id} r={r} abrir={abrir} />)}
              </Card>
            ))}
          </div>
        </>
      )}
      <p className="salas-nota">Ao marcar uma consulta, a agenda reserva a sala e os equipamentos e não deixa dois agendamentos no mesmo lugar ao mesmo tempo.</p>
    </div>
  )
}

function Reservado({ r, abrir, style, curta }: { r: Reserva; abrir: (r: Reserva) => void; curta?: boolean; style?: React.CSSProperties }) {
  const manutencao = r.motivo === 'manutencao'
  const titulo = manutencao ? 'Manutenção' : r.agendamento?.paciente?.nome || 'Paciente'
  const detalhe = manutencao ? r.observacao : r.agendamento?.medico?.nome
  const faixa = `${hhmm(r.inicio)} às ${hhmm(r.fim)}`
  const texto = <><b>{titulo}</b><span>{curta ? hhmm(r.inicio) : [hhmm(r.inicio), detalhe].filter(Boolean).join(', ')}</span></>
  const comum = { className: 'salas-reserva', style, title: [titulo, faixa, detalhe].filter(Boolean).join(', '), 'data-manutencao': manutencao || undefined, 'data-curta': curta || undefined }
  return r.agendamento?.id ? <button type="button" {...comum} onClick={() => abrir(r)}>{texto}</button> : <div {...comum}>{texto}</div>
}

const CSS = `
.salas { display: grid; grid-template-columns: minmax(0,1fr); gap: 16px; }
.salas-dia { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; } .salas-dia h2 { margin: 0 6px; font-size: 15px; font-weight: 600; letter-spacing: -.011em; } .salas-dia h2::first-letter { text-transform: uppercase; }
.salas-legenda { display: flex; gap: 16px; margin-left: auto; font-size: 13px; color: var(--texto-3); } .salas-legenda span { display: flex; align-items: center; gap: 7px; }
.salas-legenda i { width: 14px; height: 10px; border-radius: 4px; background: var(--selecao); border: 1px solid #C9D7F6; } .salas-legenda i[data-manutencao] { background: var(--apagado); border: 1px dashed var(--texto-3); }
.salas-grade { overflow-x: auto; } .salas-larga { min-width: calc(56px + var(--n) * 168px); padding: 8px 12px 12px 0; }
.salas-larga .topo, .salas-larga .corpo { display: grid; grid-template-columns: 56px repeat(var(--n), minmax(0,1fr)); }
.salas-larga .topo > div { display: grid; padding: 8px 12px 12px; min-width: 0; font-size: 13px; color: var(--texto-3); } .salas-larga .topo b { font-size: 13.5px; font-weight: 500; color: var(--texto); } .salas-larga .topo div > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.salas-larga .corpo { position: relative; height: calc(var(--horas) * 64px); border-top: 1px solid var(--linha); background: repeating-linear-gradient(to bottom, transparent 0 63px, var(--linha) 63px 64px) 56px 0 / calc(100% - 56px) 100% no-repeat; }
.salas-larga .horas { position: relative; } .salas-larga .horas span { position: absolute; right: 12px; transform: translateY(-50%); font-size: 12.5px; color: var(--texto-3); font-variant-numeric: tabular-nums; } .salas-larga .horas span:first-child { transform: translateY(4px); }
.salas-larga .sala { position: relative; border-left: 1px solid var(--linha); }
.salas .agora { position: absolute; left: 56px; right: 0; height: 2px; background: var(--azul); pointer-events: none; } .salas .agora::before { content: ''; position: absolute; left: -4px; top: -3px; width: 8px; height: 8px; border-radius: 50%; background: var(--azul); }
.salas-reserva { display: block; box-sizing: border-box; min-width: 0; padding: 5px 9px; border: 1px solid #C9D7F6; border-radius: 8px; background: var(--selecao); color: var(--texto); font: inherit; font-size: 12.5px; line-height: 1.35; text-align: left; overflow: hidden; }
.salas-reserva b, .salas-reserva span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .salas-reserva b { font-weight: 500; } .salas-reserva span { color: var(--texto-2); }
.salas-reserva[data-manutencao] { background: var(--apagado); border: 1px dashed var(--texto-3); } button.salas-reserva { cursor: pointer; } button.salas-reserva:hover { border-color: var(--azul); }
.sala .salas-reserva { position: absolute; left: 5px; right: 5px; }
.sala .salas-reserva[data-curta] { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-block: 0; } .sala .salas-reserva[data-curta] > span { flex: none; }
.salas-lista { display: none; gap: 12px; } .salas-lista h3 { display: flex; justify-content: space-between; gap: 10px; margin: 0 0 10px; font-size: 15px; font-weight: 600; } .salas-lista h3 span { font-size: 13px; font-weight: 400; color: var(--texto-3); }
.salas-lista p { margin: 0; font-size: 13.5px; color: var(--texto-3); } .salas-lista .salas-reserva { width: 100%; min-height: 48px; padding: 7px 12px; font-size: 13.5px; } .salas-lista .salas-reserva + .salas-reserva { margin-top: 6px; }
.salas-nota { margin: 0; font-size: 13px; color: var(--texto-3); }
@media (max-width: 759px) { .salas-grade, .salas-legenda { display: none; } .salas-lista { display: grid; } }
`
