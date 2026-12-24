'use client'
/**
 * Início: o dia de quem atende. Próxima pessoa em destaque, agenda de hoje e o que espera uma decisão.
 * A situação vem da agenda e da fila da recepção ao mesmo tempo (components/inicio/dia.ts).
 * Os números por período ficam em Relatórios, Evolução.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarPlus, CalendarX, ChevronRight, Undo2, FileText, MessageCircle, Mic, PenLine, Plus } from '@/components/icones'
import { supabase } from '@/lib/supabase'
import { usePageHeader } from '@/components/shell/header-context'
import { useChatNaoLidas } from '@/components/shell/useChatNaoLidas'
import { usePrimeirosPassos } from '@/components/shell/usePrimeirosPassos'
import { AcoesDoCabecalho, Avatar, Badge, Button, Card, EmptyState, Icon, SegmentedControl } from '@/components/ui'
import { ehApoio, FILTRO_APOIO } from '@/lib/cargos'
import { normalizarConvenio } from '@/lib/convenios'
import { comDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'
import { useFila } from '@/lib/atendimento/useFila'
import { esperaTexto, horaCurta } from '@/components/atendimento/partes'
import { montarDia, proximaPessoa, resumoLista, type AgendamentoDia, type LinhaDia } from '@/components/inicio/dia'
import { AVISOS_DEMO, diaDemo, PENDENCIAS_DEMO } from '@/components/inicio/demo'

type Filtro = 'todas' | 'por_atender' | 'encerradas'
type Aviso = { id: string; titulo: string; descricao: string | null; hora: string; link?: string | null }
type Pendencias = { assinar: number | null; guias: number | null; retornos: number | null }

/** Meia-noite de hoje em São Paulo, seja qual for o fuso do computador. */
const HOJE = () => new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) + 'T00:00:00-03:00')
const CAMPOS = 'id, data_hora, tipo, status, motivo, meet_link, medico_id, confirmacao_24h_enviada, confirmacao_24h_status, pacientes:paciente_id(id, nome, telefone, convenio, alergias, medicamentos_uso, foto_url)'
const AVISOS_DA_SOFIA = ['confirmacao_recusada', 'confirmacao_ignorada', 'reagendamento_solicitado', 'lista_espera_agendado']

export default function Inicio() {
  const router = useRouter()
  const [conta, setConta] = useState<{ gestor: boolean; id: string | null } | null>(null)
  const [medicos, setMedicos] = useState<{ id: string; nome: string }[]>([])
  const [ags, setAgs] = useState<AgendamentoDia[] | null>(null)
  const [erro, setErro] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [pend, setPend] = useState<Pendencias>({ assinar: null, guias: null, retornos: null })
  const [avisos, setAvisos] = useState<Aviso[]>([])
  const [agora, setAgora] = useState(() => Date.now())
  const [demo, setDemo] = useState(false)
  const conversas = useChatNaoLidas()
  const passos = usePrimeirosPassos(!!conta)
  const { fila } = useFila(conta?.gestor ? null : conta?.id, !!conta && !demo)

  const data = new Date(agora).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).replace('-feira', '')
  usePageHeader('Início', data.charAt(0).toUpperCase() + data.slice(1))

  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 60000); return () => clearInterval(t) }, [])

  useEffect(() => {
    if (ehDemo()) { setDemo(true); setConta({ gestor: false, id: MEDICO_DEMO.id }); setMedicos([{ id: MEDICO_DEMO.id, nome: MEDICO_DEMO.nome }]); return }
    const ca = localStorage.getItem('clinica_admin'), m = localStorage.getItem('medico')
    if (!ca && !m) { router.push('/login'); return }
    if (ca) {
      const admin = JSON.parse(ca)
      supabase.from('medicos').select('id, nome').eq('clinica_id', admin.clinica_id || admin.id).eq('ativo', true).not('cargo', 'in', FILTRO_APOIO)
        .then(({ data, error }) => { if (error) setErro(true); setMedicos(data || []); setConta({ gestor: true, id: null }) })
      return
    }
    const med = JSON.parse(m!)
    // O Início da recepção e da enfermagem é o próprio posto de trabalho
    if (ehApoio(med.cargo)) { router.replace(comDemo(med.cargo === 'enfermagem' ? '/atendimento/triagem' : '/atendimento/recepcao')); return }
    setMedicos([{ id: med.id, nome: med.nome }]); setConta({ gestor: false, id: med.id })
  }, [router, tentativa])

  const ids = useMemo(() => medicos.map(m => m.id), [medicos])
  const carregar = useCallback(async () => {
    if (!conta) return
    if (ehDemo()) {
      setAgs(diaDemo().ags); setPend(PENDENCIAS_DEMO)
      setAvisos(AVISOS_DEMO.map(a => ({ ...a, hora: new Date(Date.now() - a.minutos * 60000).toISOString() })))
      return
    }
    if (!ids.length) { setAgs([]); return }
    const ini = HOJE(), fim = new Date(ini.getTime() + 864e5), hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
    const contar = (q: any): Promise<number | null> => q.then((r: any) => (r.error ? null : r.count || 0))
    const [dia, assinar, guias, retornos] = await Promise.all([
      supabase.from('agendamentos').select(CAMPOS).in('medico_id', ids).gte('data_hora', ini.toISOString()).lt('data_hora', fim.toISOString()).order('data_hora'),
      conta.gestor ? null : contar(supabase.from('consultas').select('id', { count: 'exact', head: true }).in('medico_id', ids).eq('assinatura', 'rascunho')),
      contar(supabase.from('guias_tiss').select('id', { count: 'exact', head: true }).in('medico_id', ids).in('status', ['glosada', 'paga_parcial'])),
      contar(supabase.from('retornos').select('id', { count: 'exact', head: true }).in('medico_id', ids).in('status', ['pendente', 'lembrado']).lt('data_prevista', hoje)),
    ])
    setErro(!!dia.error)
    setAgs((dia.data as any[]) || [])
    setPend({ assinar, guias, retornos })
    fetch('/api/notificacoes-sofia?filtro=todas&limite=30').then(r => r.json()).then(d => setAvisos((d.notificacoes || [])
      .filter((n: any) => AVISOS_DA_SOFIA.includes(n.tipo)).slice(0, 4)
      .map((n: any) => ({ id: n.id, titulo: n.titulo, descricao: n.descricao, hora: n.criada_em, link: n.link })))).catch(() => {})
  }, [conta, ids])
  useEffect(() => { carregar() }, [carregar])
  // Voltou para a aba ou a fila andou: confere a agenda de novo
  useEffect(() => { window.addEventListener('focus', carregar); return () => window.removeEventListener('focus', carregar) }, [carregar])

  const linhas = useMemo(() => montarDia(ags || [], demo ? diaDemo().fila : fila?.atendimentos || [], agora), [ags, fila, demo, agora])
  const proxima = useMemo(() => proximaPessoa(linhas), [linhas])
  if (!conta) return null

  const porAtender = linhas.filter(l => l.grupo === 'por_atender'), encerradas = linhas.filter(l => l.grupo === 'encerrada')
  const visiveis = filtro === 'todas' ? linhas : filtro === 'por_atender' ? porAtender : encerradas
  const varios = medicos.length > 1
  const nomeMedico = (id: string) => medicos.find(m => m.id === id)?.nome || ''
  const ir = (rota: string) => router.push(comDemo(rota))
  const iniciar = (l: LinhaDia) => {
    if (l.online) return ir('/teleconsulta')
    if (l.atendimento) return ir('/atendimento/consultorio')
    const p = new URLSearchParams({ paciente_id: l.paciente?.id || '', paciente_nome: l.paciente?.nome || '', paciente_tel: l.paciente?.telefone || '', medico_id: l.medico_id || '' })
    ir('/nova-consulta?' + p)
  }
  const agir = (l: LinhaDia) => l.acao === 'lembrar' ? ir('/chat') : ir(`/agenda?novo=1&paciente_id=${l.paciente?.id || ''}&medico_id=${l.medico_id}`)
  const faltam = passos?.filter(p => !p.feito).length || 0

  return (
    <div className="c360-pagina inicio">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <AcoesDoCabecalho>
        <Button variant="secondary" icon={CalendarPlus} onClick={() => ir('/agenda?novo=1')}>Agendar</Button>
        {!conta.gestor && <Button icon={Plus} onClick={() => ir('/nova-consulta')}>Nova consulta</Button>}
      </AcoesDoCabecalho>

      <div className="inicio-principal">
        {ags === null ? <div className="c360-skel" style={{ height: 158, borderRadius: 16 }} /> : proxima && (
          <Proxima l={proxima} agora={agora} medico={varios ? nomeMedico(proxima.medico_id) : ''} onFicha={() => ir('/pacientes/' + proxima.paciente!.id)} onIniciar={conta.gestor ? undefined : () => iniciar(proxima)} />
        )}

        <Card padding={0}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 20px', flexWrap: 'wrap' }}>
            <h2 className="inicio-h2">Agenda de hoje</h2>
            <SegmentedControl<Filtro> value={filtro} onChange={setFiltro} options={[
              { value: 'todas', label: `Todas ${linhas.length}` }, { value: 'por_atender', label: `Por atender ${porAtender.length}` }, { value: 'encerradas', label: `Encerradas ${encerradas.length}` },
            ]} />
            <button type="button" className="inicio-link" style={{ marginLeft: 'auto' }} onClick={() => ir('/agenda')}>Ver semana</button>
          </div>
          {ags === null ? (
            <div style={{ padding: '0 20px 20px', display: 'grid', gap: 10 }}>{[0, 1, 2, 3, 4].map(i => <div key={i} className="c360-skel" style={{ height: 34, borderRadius: 10 }} />)}</div>
          ) : erro ? (
            <EmptyState icon={CalendarX} titulo="A agenda não carregou" descricao="Confira a conexão com a internet e tente de novo." acao={<Button variant="secondary" onClick={() => { setErro(false); setAgs(null); setTentativa(t => t + 1) }}>Tentar de novo</Button>} />
          ) : !visiveis.length ? (
            <EmptyState icon={CalendarX} titulo={linhas.length ? 'Ninguém nesta lista' : 'Nenhuma consulta hoje'} descricao={linhas.length ? 'Escolha outra aba para ver o resto do dia.' : 'Os horários marcados para hoje aparecem aqui.'}
              acao={!linhas.length ? <Button icon={CalendarPlus} onClick={() => ir('/agenda?novo=1')}>Agendar consulta</Button> : undefined} />
          ) : (
            <div style={{ padding: '0 12px 12px', overflowX: 'auto' }}>
              <table className="inicio-tabela">
                <thead><tr><th style={{ width: 64 }}>Hora</th><th>Paciente</th><th className="so-largo">Tipo</th>{varios ? <th className="so-largo">Médico</th> : <th className="so-largo">Convênio</th>}<th>Situação</th><th aria-label="Ação" /></tr></thead>
                <tbody>
                  {visiveis.map(l => (
                    <tr key={l.id} data-atual={l === proxima || undefined} data-encerrada={l.grupo === 'encerrada' || undefined}>
                      <td className="hora">{horaCurta(l.hora)}</td>
                      <td>
                        <button type="button" className="pessoa" disabled={!l.paciente} onClick={() => ir('/pacientes/' + l.paciente!.id)}>
                          <span className="so-largo"><Avatar nome={l.paciente?.nome || 'Paciente'} src={l.paciente?.foto_url} size={28} /></span><span>{l.paciente?.nome || l.motivo || 'Sem paciente'}</span>
                        </button>
                      </td>
                      <td className="so-largo">{l.tipo}</td>
                      <td className="so-largo">{varios ? nomeMedico(l.medico_id) : normalizarConvenio(l.paciente?.convenio)}</td>
                      <td><Badge tone={l.situacao.tom} dot>{l.situacao.texto}</Badge></td>
                      <td style={{ textAlign: 'right' }}>{l.acao && l.paciente && <button type="button" className="inicio-link" onClick={() => agir(l)} aria-label={`${l.acao === 'lembrar' ? 'Lembrar' : 'Remarcar'} ${l.paciente.nome}`}>{l.acao === 'lembrar' ? 'Lembrar' : 'Remarcar'}</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <aside className="inicio-lado">
        {faltam > 0 && passos && (
          <Card onClick={() => ir('/primeiros-passos')}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}><h2 className="inicio-h2" style={{ flex: 1 }}>Primeiros passos</h2><span style={{ fontSize: 13, color: 'var(--texto-3)' }}>{passos.length - faltam} de {passos.length}</span></div>
            <div style={{ marginTop: 6, fontSize: 13, color: 'var(--texto-2)' }}>Próximo: {passos.find(p => !p.feito)!.titulo.toLowerCase().replace('whatsapp', 'WhatsApp').replace('sofia', 'Sofia')}</div>
          </Card>
        )}
        <Card>
          <h2 className="inicio-h2" style={{ marginBottom: 8 }}>Pendências</h2>
          <Pendencia icone={PenLine} texto="Prontuários para assinar" n={pend.assinar} onClick={() => ir('/historico?assinar=1')} />
          <Pendencia icone={MessageCircle} texto="Conversas não lidas" n={conversas} onClick={() => ir('/chat')} />
          <Pendencia icone={FileText} texto="Guias com ajuste" n={pend.guias} onClick={() => ir('/faturamento')} />
          <Pendencia icone={Undo2} texto="Retornos atrasados" n={pend.retornos} onClick={() => ir('/retornos')} />
        </Card>
        <SeuDia linhas={linhas} titulo={conta.gestor ? 'O dia da clínica' : 'Seu dia'} />
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: 10 }}><h2 className="inicio-h2" style={{ flex: 1 }}>Sofia no WhatsApp</h2><button type="button" className="inicio-link" onClick={() => ir('/chat')}>Abrir</button></div>
          {!avisos.length ? <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: 'var(--texto-3)' }}>Pedidos de remarcação e respostas dos pacientes aparecem aqui.</p> : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 14 }}>
              {avisos.map(a => (
                <li key={a.id} style={{ display: 'flex', gap: 12, fontSize: 13.5, lineHeight: 1.45 }}>
                  <time dateTime={a.hora} style={{ color: 'var(--texto-3)', fontSize: 13, width: 38, flexShrink: 0 }}>{new Date(a.hora).getTime() >= HOJE().getTime() ? horaCurta(a.hora) : new Date(a.hora).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</time>
                  <span style={{ minWidth: 0 }}>{a.titulo}{a.descricao && <span style={{ display: 'block', color: 'var(--texto-3)', fontSize: 13 }}>{a.descricao}</span>}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </aside>
    </div>
  )
}

function Proxima({ l, agora, medico, onFicha, onIniciar }: { l: LinhaDia; agora: number; medico: string; onFicha: () => void; onIniciar?: () => void }) {
  const p = l.paciente!
  const min = Math.max(0, Math.round((agora - new Date(l.atendimento?.chegada_em || agora).getTime()) / 60000))
  const quando = l.atendimento?.status === 'em_atendimento' ? 'em consulta agora' : l.atendimento ? `na recepção há ${esperaTexto(min).replace('agora', 'menos de 1 min')}` : l.situacao.texto.toLowerCase()
  const itens: [string, string][] = [
    ['Motivo', l.motivo || 'Não informado'], ['Alergias', p.alergias?.trim() || 'Nenhuma registrada'],
    ['Em uso', resumoLista(p.medicamentos_uso, 'medicamentos') || 'Nada registrado'], ['Convênio', normalizarConvenio(p.convenio)],
  ]
  return (
    <section className="inicio-proxima" aria-label="Próximo paciente">
      <div className="topo">
        <Avatar nome={p.nome} src={p.foto_url} size={56} />
        <div style={{ flex: '1 1 200px', minWidth: 0 }}>
          <h2>{p.nome}</h2>
          <p>{horaCurta(l.hora)}, {quando}{medico && ` com ${medico}`}</p>
        </div>
        <div className="botoes">
          <button type="button" className="ficha" onClick={onFicha}>Abrir ficha</button>
          {onIniciar && <button type="button" className="iniciar" onClick={onIniciar}><Icon icon={Mic} size={17} />{l.atendimento?.status === 'em_atendimento' ? 'Continuar consulta' : l.online ? 'Abrir teleconsulta' : 'Iniciar consulta'}</button>}
        </div>
      </div>
      <dl>{itens.map(([t, v]) => <div key={t}><dt>{t}</dt><dd title={v}>{v}</dd></div>)}</dl>
    </section>
  )
}

function Pendencia({ icone, texto, n, onClick }: { icone: any; texto: string; n: number | null; onClick: () => void }) {
  if (n === null) return null
  return (
    <button type="button" className="inicio-pendencia" onClick={onClick}>
      <Icon icon={icone} size={18} color="var(--icone)" /><span style={{ flex: 1 }}>{texto}</span>
      <span style={{ fontWeight: n ? 600 : 400, color: n ? 'var(--texto)' : 'var(--texto-3)' }}>{n}</span><ChevronRight size={14} color="var(--texto-3)" aria-hidden />
    </button>
  )
}

function SeuDia({ linhas, titulo }: { linhas: LinhaDia[]; titulo: string }) {
  const atendidos = linhas.filter(l => l.atendido).length, faltas = linhas.filter(l => l.faltou).length, abertas = linhas.filter(l => l.grupo === 'por_atender')
  const total = atendidos + faltas + abertas.length
  const nums: [string, string][] = [[String(atendidos), atendidos === 1 ? 'atendido' : 'atendidos'], [String(faltas), faltas === 1 ? 'falta' : 'faltas'], [String(abertas.length), 'por atender'], [abertas.length ? horaCurta(abertas[abertas.length - 1].hora) : '', 'último horário']]
  return (
    <Card>
      <h2 className="inicio-h2">{titulo}</h2>
      <div aria-hidden style={{ display: 'flex', gap: 3, height: 6, margin: '16px 0' }}>
        {atendidos > 0 && <span style={{ flex: atendidos, background: 'var(--azul)', borderRadius: 99 }} />}
        {faltas > 0 && <span style={{ flex: faltas, background: 'var(--erro-ponto)', borderRadius: 99 }} />}
        {(abertas.length > 0 || !total) && <span style={{ flex: abertas.length || 1, background: 'rgba(20,30,50,.08)', borderRadius: 99 }} />}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        {nums.filter(([v]) => v).map(([v, r]) => <div key={r}><div style={{ fontSize: 21, fontWeight: 600, letterSpacing: '-.02em' }}>{v}</div><div style={{ fontSize: 12.5, color: 'var(--texto-3)', marginTop: 2 }}>{r}</div></div>)}
      </div>
    </Card>
  )
}

const CSS = `
.inicio { display: grid; grid-template-columns: minmax(0,1fr) 312px; gap: 16px; align-items: start; }
.inicio-principal, .inicio-lado { display: grid; grid-template-columns: minmax(0,1fr); gap: 16px; min-width: 0; }
.inicio-h2 { margin: 0; font-size: 15px; font-weight: 600; letter-spacing: -.01em; }
.inicio-link { border: 0; background: none; padding: 4px 2px; font: inherit; font-size: 13px; font-weight: 500; color: var(--azul-texto); cursor: pointer; border-radius: 6px; white-space: nowrap; }
.inicio-link:hover { text-decoration: underline; text-underline-offset: 3px; }
.inicio-proxima { background: linear-gradient(180deg,#4C74DE,#3F62C4); color: #fff; border-radius: 16px; padding: 22px 24px; }
.inicio-proxima .topo { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
.inicio-proxima h2 { margin: 0; font-size: 26px; font-weight: 500; letter-spacing: -.03em; line-height: 1.15; }
.inicio-proxima p { margin: 4px 0 0; font-size: 14px; }
.inicio-proxima .botoes { display: flex; gap: 8px; flex-wrap: wrap; }
.inicio-proxima button { min-height: 34px; white-space: nowrap; padding: 0 14px; border: 0; border-radius: 10px; font: inherit; font-size: 13.5px; font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; transition: background-color .2s; }
.inicio-proxima button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.inicio-proxima .ficha { background: rgba(255,255,255,.18); color: #fff; } .inicio-proxima .ficha:hover { background: rgba(255,255,255,.28); }
.inicio-proxima .iniciar { background: #fff; color: var(--tinta); } .inicio-proxima .iniciar:hover { background: #EEF3FF; }
.inicio-proxima dl { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 16px; margin: 20px 0 0; }
.inicio-proxima dt { font-size: 13px; } .inicio-proxima dd { margin: 3px 0 0; font-size: 14.5px; font-weight: 500; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.inicio-tabela { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 13.5px; }
.inicio-tabela th { height: 34px; padding: 0 8px; text-align: left; font-weight: 400; font-size: 13px; color: var(--texto-2); background: var(--apagado); white-space: nowrap; }
.inicio-tabela th:first-child { border-radius: 10px 0 0 10px; } .inicio-tabela th:last-child { border-radius: 0 10px 10px 0; }
.inicio-tabela td { height: 45px; padding: 0 8px; border-bottom: 1px solid var(--linha); color: var(--texto-2); white-space: nowrap; }
.inicio-tabela tr:last-child td { border-bottom: 0; }
.inicio-tabela .hora { color: var(--texto); font-weight: 500; font-variant-numeric: tabular-nums; }
.inicio-tabela .pessoa { display: inline-flex; align-items: center; gap: 10px; border: 0; background: none; padding: 0; font: inherit; font-weight: 500; color: var(--texto); cursor: pointer; text-align: left; border-radius: 8px; }
.inicio-tabela .pessoa:not(:disabled):hover span:last-child { text-decoration: underline; text-underline-offset: 3px; }
.inicio-tabela [data-encerrada] .hora, .inicio-tabela [data-encerrada] .pessoa { font-weight: 400; color: var(--texto-2); }
.inicio-tabela [data-atual] td { background: var(--azul-suave); }
.inicio-pendencia { display: flex; align-items: center; gap: 12px; width: calc(100% + 16px); height: 46px; margin: 0 -8px; padding: 0 8px; border: 0; border-radius: 10px; background: none; font: inherit; font-size: 13.5px; color: var(--texto); text-align: left; cursor: pointer; }
.inicio-pendencia:hover { background: var(--apagado); }
@media (max-width: 480px) { .inicio-proxima { padding: 20px 18px; } .inicio-proxima .ficha { flex: 0 0 auto; } .inicio-tabela th, .inicio-tabela td { padding: 0 6px; } }
@media (max-width: 1100px) { .inicio { grid-template-columns: minmax(0,1fr); } .inicio-lado { grid-template-columns: repeat(auto-fit,minmax(260px,1fr)); align-items: start; } }
@media (max-width: 760px) { .inicio-proxima dl { grid-template-columns: 1fr 1fr; } .inicio-proxima .botoes, .inicio-proxima .botoes button { flex: 1; justify-content: center; } .inicio-proxima button { height: 44px; } .inicio-tabela .so-largo { display: none; } .inicio-tabela .pessoa { white-space: normal; } .inicio-tabela td { height: 52px; } }
`
