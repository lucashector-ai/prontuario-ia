'use client'
/**
 * Meu dia: o Início de quem atende. Próxima pessoa em destaque, agenda de hoje e o que espera uma decisão.
 * A situação vem da agenda e da fila da recepção ao mesmo tempo (components/inicio/dia.ts).
 * Quem administra a clínica vê também a Visão da clínica (VisaoClinica.tsx).
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarPlus, CalendarX, Undo2, FileText, MessageCircle, Mic, PenLine, Plus } from '@/components/icones'
import { supabase } from '@/lib/supabase'
import { usePageHeader } from '@/components/shell/header-context'
import { useChatNaoLidas } from '@/components/shell/useChatNaoLidas'
import { usePrimeirosPassos } from '@/components/shell/usePrimeirosPassos'
import { AcoesDoCabecalho, Avatar, Badge, Button, Card, EmptyState, Icon, SegmentedControl } from '@/components/ui'
import { recursoLiberado } from '@/lib/planos'
import { usePlano } from '@/lib/usePlano'
import { normalizarConvenio } from '@/lib/convenios'
import { comDemo, ehDemo } from '@/lib/demo'
import { useFila } from '@/lib/atendimento/useFila'
import { esperaTexto, horaCurta } from '@/components/atendimento/partes'
import { montarDia, proximaPessoa, resumoLista, type AgendamentoDia, type LinhaDia } from './dia'
import { diaDemo, PENDENCIAS_DEMO } from './demo'
import { CSS_INICIO, Pendencia, PrimeirosPassos, SofiaNoWhatsApp, dataPorExtenso, inicioDeHoje } from './pecas'

type Filtro = 'todas' | 'por_atender' | 'encerradas'
type Pendencias = { assinar: number | null; guias: number | null; retornos: number | null }

const CAMPOS = 'id, data_hora, tipo, status, motivo, meet_link, medico_id, confirmacao_24h_enviada, confirmacao_24h_status, pacientes:paciente_id(id, nome, telefone, convenio, alergias, medicamentos_uso, foto_url)'

export function MeuDia({ medico, topo }: { medico: { id: string }; topo?: React.ReactNode }) {
  const router = useRouter()
  const [ags, setAgs] = useState<AgendamentoDia[] | null>(null)
  const [erro, setErro] = useState(false)
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [pend, setPend] = useState<Pendencias>({ assinar: null, guias: null, retornos: null })
  const [agora, setAgora] = useState(() => Date.now())
  const [demo] = useState(ehDemo)
  const conversas = useChatNaoLidas()
  const passos = usePrimeirosPassos()
  const plano = usePlano()
  const temGuias = recursoLiberado(plano, 'tiss')
  const { fila } = useFila(medico.id, !demo)

  usePageHeader('Início', dataPorExtenso(agora))

  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 60000); return () => clearInterval(t) }, [])

  const carregar = useCallback(async () => {
    if (ehDemo()) {
      setAgs(diaDemo().ags); setPend(PENDENCIAS_DEMO)
      return
    }
    const ini = inicioDeHoje(), fim = new Date(ini.getTime() + 864e5), hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
    const contar = (q: any): Promise<number | null> => q.then((r: any) => (r.error ? null : r.count || 0))
    const [dia, assinar, guias, retornos] = await Promise.all([
      supabase.from('agendamentos').select(CAMPOS).eq('medico_id', medico.id).gte('data_hora', ini.toISOString()).lt('data_hora', fim.toISOString()).order('data_hora'),
      contar(supabase.from('consultas').select('id', { count: 'exact', head: true }).eq('medico_id', medico.id).eq('assinatura', 'rascunho')),
      contar(supabase.from('guias_tiss').select('id', { count: 'exact', head: true }).eq('medico_id', medico.id).in('status', ['glosada', 'paga_parcial'])),
      contar(supabase.from('retornos').select('id', { count: 'exact', head: true }).eq('medico_id', medico.id).in('status', ['pendente', 'lembrado']).lt('data_prevista', hoje)),
    ])
    setErro(!!dia.error)
    setAgs((dia.data as any[]) || [])
    setPend({ assinar, guias, retornos })
  }, [medico.id])
  useEffect(() => { carregar() }, [carregar])
  // Voltou para a aba ou a fila andou: confere a agenda de novo
  useEffect(() => { window.addEventListener('focus', carregar); return () => window.removeEventListener('focus', carregar) }, [carregar])

  const linhas = useMemo(() => montarDia(ags || [], demo ? diaDemo().fila : fila?.atendimentos || [], agora), [ags, fila, demo, agora])
  const proxima = useMemo(() => proximaPessoa(linhas), [linhas])

  const porAtender = linhas.filter(l => l.grupo === 'por_atender'), encerradas = linhas.filter(l => l.grupo === 'encerrada')
  const visiveis = filtro === 'todas' ? linhas : filtro === 'por_atender' ? porAtender : encerradas
  const ir = (rota: string) => router.push(comDemo(rota))
  const iniciar = (l: LinhaDia) => {
    if (l.online) return ir('/teleconsulta')
    if (l.atendimento) return ir('/atendimento/consultorio')
    const p = new URLSearchParams({ paciente_id: l.paciente?.id || '', paciente_nome: l.paciente?.nome || '', paciente_tel: l.paciente?.telefone || '', medico_id: l.medico_id || '' })
    ir('/nova-consulta?' + p)
  }
  const agir = (l: LinhaDia) => l.acao === 'lembrar' ? ir('/chat') : ir(`/agenda?novo=1&paciente_id=${l.paciente?.id || ''}&medico_id=${l.medico_id}`)

  return (
    <div className="c360-pagina" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 16 }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {topo}
      <AcoesDoCabecalho>
        <Button variant="secondary" icon={CalendarPlus} onClick={() => ir('/agenda?novo=1')}>Agendar</Button>
        <Button icon={Plus} onClick={() => ir('/nova-consulta')}>Nova consulta</Button>
      </AcoesDoCabecalho>

      <div className="inicio"><div className="inicio-principal">
        {ags === null ? <div className="c360-skel" style={{ height: 158, borderRadius: 16 }} /> : proxima && (
          <Proxima l={proxima} agora={agora} onFicha={() => ir('/pacientes/' + proxima.paciente!.id)} onIniciar={() => iniciar(proxima)} />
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
            <EmptyState icon={CalendarX} titulo="A agenda não carregou" descricao="Confira a conexão com a internet e tente de novo." acao={<Button variant="secondary" onClick={() => { setErro(false); setAgs(null); carregar() }}>Tentar de novo</Button>} />
          ) : !visiveis.length ? (
            <EmptyState icon={CalendarX} titulo={linhas.length ? 'Ninguém nesta lista' : 'Nenhuma consulta hoje'} descricao={linhas.length ? 'Escolha outra aba para ver o resto do dia.' : 'Os horários marcados para hoje aparecem aqui.'}
              acao={!linhas.length ? <Button icon={CalendarPlus} onClick={() => ir('/agenda?novo=1')}>Agendar consulta</Button> : undefined} />
          ) : (
            <div style={{ padding: '0 12px 12px', overflowX: 'auto' }}>
              <table className="inicio-tabela">
                <thead><tr><th style={{ width: 64 }}>Hora</th><th>Paciente</th><th className="so-largo">Tipo</th><th className="so-largo">Convênio</th><th>Situação</th><th aria-label="Ação" /></tr></thead>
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
                      <td className="so-largo">{normalizarConvenio(l.paciente?.convenio)}</td>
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
        <PrimeirosPassos passos={passos} onAbrir={() => ir('/primeiros-passos')} />
        <Card>
          <h2 className="inicio-h2" style={{ marginBottom: 8 }}>Pendências</h2>
          <Pendencia icone={PenLine} texto="Prontuários para assinar" n={pend.assinar} onClick={() => ir('/historico?assinar=1')} />
          <Pendencia icone={MessageCircle} texto="Conversas não lidas" n={conversas} onClick={() => ir('/chat')} />
          <Pendencia icone={FileText} texto="Guias com ajuste" n={temGuias ? pend.guias : null} onClick={() => ir('/faturamento')} />
          <Pendencia icone={Undo2} texto="Retornos atrasados" n={pend.retornos} onClick={() => ir('/retornos')} />
        </Card>
        <SeuDia linhas={linhas} />
        <SofiaNoWhatsApp onAbrir={() => ir('/chat')} />
      </aside></div>
    </div>
  )
}

function Proxima({ l, agora, onFicha, onIniciar }: { l: LinhaDia; agora: number; onFicha: () => void; onIniciar: () => void }) {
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
          <p>{horaCurta(l.hora)}, {quando}</p>
        </div>
        <div className="botoes">
          <button type="button" className="ficha" onClick={onFicha}>Abrir ficha</button>
          <button type="button" className="iniciar" onClick={onIniciar}><Icon icon={Mic} size={17} />{l.atendimento?.status === 'em_atendimento' ? 'Continuar consulta' : l.online ? 'Abrir teleconsulta' : 'Iniciar consulta'}</button>
        </div>
      </div>
      <dl>{itens.map(([t, v]) => <div key={t}><dt>{t}</dt><dd title={v}>{v}</dd></div>)}</dl>
    </section>
  )
}

function SeuDia({ linhas }: { linhas: LinhaDia[] }) {
  const atendidos = linhas.filter(l => l.atendido).length, faltas = linhas.filter(l => l.faltou).length, abertas = linhas.filter(l => l.grupo === 'por_atender')
  const total = atendidos + faltas + abertas.length
  const nums: [string, string][] = [[String(atendidos), atendidos === 1 ? 'atendido' : 'atendidos'], [String(faltas), faltas === 1 ? 'falta' : 'faltas'], [String(abertas.length), 'por atender'], [abertas.length ? horaCurta(abertas[abertas.length - 1].hora) : '', 'último horário']]
  return (
    <Card>
      <h2 className="inicio-h2">Seu dia</h2>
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

const CSS = CSS_INICIO + `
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
@media (max-width: 760px) { .inicio-proxima dl { grid-template-columns: 1fr 1fr; } .inicio-proxima .botoes, .inicio-proxima .botoes button { flex: 1; justify-content: center; } .inicio-proxima button { height: 44px; } }
@media (max-width: 480px) { .inicio-proxima { padding: 20px 18px; } .inicio-proxima .ficha { flex: 0 0 auto; } }
`
