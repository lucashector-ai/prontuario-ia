'use client'
/**
 * Visão da clínica: o Início de quem administra. O dia de todos, o que espera uma decisão e como vai o mês.
 * Cada número abre a sua lista. A fila ao vivo fica em Atendimento; a análise completa, em Relatórios.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarCheck, CalendarPlus, CalendarX, CircleCheck, Clock, DoorOpen, FileText, Globe, MessageCircle, Package, PenLine, RotateCw, Undo2, UserPlus, Users } from '@/components/icones'
import { usePageHeader } from '@/components/shell/header-context'
import { useChatNaoLidas } from '@/components/shell/useChatNaoLidas'
import { usePerfil } from '@/components/shell/usePerfil'
import { usePrimeirosPassos } from '@/components/shell/usePrimeirosPassos'
import { AcoesDoCabecalho, Avatar, Badge, Button, Card, EmptyState } from '@/components/ui'
import { horaCurta } from '@/components/atendimento/partes'
import { EstiloRelatorios, Numero, Numeros, SkeletonBloco, nf, pctTxt } from '@/components/relatorios/comuns'
import { Colunas } from '@/components/relatorios/graficos'
import { textoVariacao } from '@/components/relatorios/texto'
import { taxa, variacao } from '@/lib/relatorios/calculos'
import { MESES_CURTOS } from '@/lib/relatorios/periodo'
import { useFila } from '@/lib/atendimento/useFila'
import { hojeSP } from '@/lib/atendimento/comum'
import { fmtCreditos } from '@/lib/creditos'
import { comDemo, ehDemo } from '@/lib/demo'
import { porProfissional, type VisaoClinica as Dados } from '@/lib/visao-clinica'
import { montarDia } from './dia'
import { CSS_INICIO, Pendencia, PrimeirosPassos, SofiaNoWhatsApp, dataPorExtenso } from './pecas'
import { visaoDemo } from './visaoDemo'

const BASE = { de: 'do mesmo período do mês passado', a: 'ao mesmo período do mês passado' }

export function VisaoClinica({ topo }: { topo?: React.ReactNode }) {
  const router = useRouter()
  const { fila: temFila, pronto } = usePerfil()
  const [demo] = useState(() => (ehDemo() ? visaoDemo() : null))
  const [dados, setDados] = useState<Dados | null>(demo?.visao || null)
  const [erro, setErro] = useState('')
  const [agora, setAgora] = useState(() => demo?.agora || Date.now())
  const conversas = useChatNaoLidas()
  const passos = usePrimeirosPassos()
  const { fila } = useFila(null, pronto && temFila && !demo)
  usePageHeader('Início', dataPorExtenso(agora))

  const carregar = useCallback(async () => {
    if (demo) return
    try {
      const r = await fetch('/api/visao-clinica'), j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || 'Os números da clínica não carregaram. Tente de novo.')
      setDados(j); setErro('')
    } catch (e: any) { setErro(e instanceof TypeError ? 'Confira a conexão com a internet e tente de novo.' : e.message) }
  }, [demo])
  useEffect(() => {
    carregar()
    if (demo) return
    window.addEventListener('focus', carregar)
    const t = setInterval(() => { setAgora(Date.now()); if (document.visibilityState === 'visible') carregar() }, 60000)
    return () => { window.removeEventListener('focus', carregar); clearInterval(t) }
  }, [carregar, demo])

  const linhas = useMemo(() => montarDia(dados?.hoje || [], demo?.fila || fila?.atendimentos || [], agora).filter(l => l.situacao.texto !== 'Cancelada'), [dados, demo, fila, agora])
  const profs = useMemo(() => porProfissional(dados?.profissionais || [], linhas, temFila), [dados, linhas, temFila])
  const ir = (rota: string) => router.push(comDemo(rota))

  if (erro && !dados) return <div className="c360-pagina">{topo}<Card><EmptyState icon={CalendarX} titulo="A visão da clínica não carregou" descricao={erro} acao={<Button variant="secondary" icon={RotateCw} onClick={carregar}>Tentar de novo</Button>} /></Card></div>

  const carregando = !dados
  const atendidos = linhas.filter(l => l.atendido).length, faltas = linhas.filter(l => l.faltou).length
  const abertas = linhas.filter(l => l.grupo === 'por_atender'), naClinica = abertas.filter(l => l.atendimento).length, vaoChegar = abertas.filter(l => !l.atendimento && l.situacao.texto !== 'Avisou que não vem').length
  const semResposta = linhas.filter(l => l.situacao.texto === 'Não chegou').length
  const p = dados?.pendencias, m = dados?.mes
  const amanha = new Date(new Date(hojeSP() + 'T12:00:00Z').getTime() + 864e5).toISOString().slice(0, 10)
  const itens = p ? [
    { icone: Globe, texto: 'Pedidos da agenda online', n: p.pedidos, rota: '/agenda?pedidos=1' },
    { icone: CalendarCheck, texto: 'Consultas de amanhã sem confirmação', n: p.semConfirmacao, rota: `/agenda?data=${amanha}` },
    { icone: MessageCircle, texto: 'Conversas não lidas', n: conversas, rota: '/chat' },
    { icone: DoorOpen, texto: 'Saídas para resolver', n: p.saidas, rota: '/atendimento/saidas' },
    { icone: Undo2, texto: 'Retornos atrasados', n: p.retornos, rota: '/retornos' },
    { icone: FileText, texto: 'Guias com ajuste', n: p.guias, rota: '/faturamento' },
    { icone: Package, texto: 'Itens de estoque acabando', n: p.estoqueBaixo, rota: '/estoque' },
    { icone: Package, texto: 'Itens vencidos ou perto de vencer', n: p.estoqueVencendo, rota: '/estoque' },
    { icone: PenLine, texto: 'Prontuários por assinar', n: p.assinar, apoio: 'Cada profissional assina os seus' },
  ].filter(i => i.n) : []

  const taxaDe = (c?: Dados['mes']['atual']) => (c && c.faltas !== null && c.realizados !== null ? taxa(c.faltas, c.faltas + c.realizados) : null)
  const txt = (v: number | null | undefined) => (v === null || v === undefined ? 'Sem dados' : nf(v))
  const meses = (dados?.porMes || []).map((x, i, l) => {
    const [ano, mes] = x.mes.split('-').map(Number), n = x.realizados || 0, nome = `${MESES_CURTOS[mes - 1]} de ${ano}`
    return { rotulo: MESES_CURTOS[mes - 1], valor: n, dica: `${nome}${i === l.length - 1 ? ', até hoje' : ''}: ${nf(n)} ${n === 1 ? 'consulta' : 'consultas'}` }
  })
  const c = dados?.creditos, totalCreditos = c && c.limite !== null ? c.limite + c.extras : null
  const pouco = !!(c && totalCreditos && c.disponivel !== null && c.disponivel < totalCreditos * 0.15)

  return (
    <div className="c360-pagina visao">
      <style dangerouslySetInnerHTML={{ __html: CSS_INICIO + CSS }} /><EstiloRelatorios />
      <AcoesDoCabecalho><Button icon={CalendarPlus} onClick={() => ir('/agenda?novo=1')}>Agendar</Button></AcoesDoCabecalho>
      {topo}
      {dados && !dados.profissionais.length && (
        <Card><EmptyState icon={UserPlus} titulo="Cadastre quem atende" descricao="A agenda, as consultas e o WhatsApp ficam no nome de um profissional. Depois disso, o dia da clínica aparece aqui." acao={<Button icon={UserPlus} onClick={() => ir('/admin?add=medico')}>Cadastrar profissional</Button>} /></Card>
      )}

      <Numeros>
        <Abre rota={() => ir('/agenda')}><Numero label="Atendidos hoje" valor={nf(atendidos)} icon={CircleCheck} carregando={carregando} apoio={linhas.length ? `de ${nf(linhas.length)} ${linhas.length === 1 ? 'consulta' : 'consultas'}` : 'Nenhuma consulta hoje'} /></Abre>
        {temFila && <Abre rota={() => ir('/atendimento/agora')}><Numero label="Na clínica agora" valor={nf(naClinica)} icon={Users} carregando={carregando} apoio={naClinica ? 'na espera ou em consulta' : 'Ninguém na espera'} /></Abre>}
        <Abre rota={() => ir('/agenda')}><Numero label="Ainda vão chegar" valor={nf(vaoChegar)} icon={Clock} carregando={carregando} apoio={semResposta ? `${nf(semResposta)} já ${semResposta === 1 ? 'passou' : 'passaram'} do horário` : abertas.length ? `Última às ${horaCurta(abertas[abertas.length - 1].hora)}` : 'Agenda do dia encerrada'} /></Abre>
        <Abre rota={() => ir('/agenda')}><Numero label="Faltas hoje" valor={nf(faltas)} icon={CalendarX} carregando={carregando} apoio={faltas ? 'Dá para remarcar pela agenda' : 'Nenhuma até agora'} /></Abre>
      </Numeros>

      <div className="inicio">
        <div className="inicio-principal">
          {!!dados?.profissionais.length && (
            <Card padding={0}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 20px 10px' }}><h2 className="inicio-h2" style={{ flex: 1 }}>Profissionais hoje</h2><button type="button" className="inicio-link" onClick={() => ir('/agenda')}>Ver agenda</button></div>
              <div style={{ padding: '0 12px 12px', overflowX: 'auto' }}>
                <table className="inicio-tabela">
                  <thead><tr><th>Profissional</th>{temFila && <th>Agora</th>}<th>Atendidos</th><th className="so-largo">Próximo horário</th></tr></thead>
                  <tbody>
                    {profs.map(x => (
                      <tr key={x.id} data-encerrada={!x.total || undefined}>
                        <td><span className="pessoa" style={{ cursor: 'default' }}><span className="so-largo"><Avatar nome={x.nome} src={x.foto_url} size={28} /></span><span>{x.nome}</span></span></td>
                        {temFila && <td>{x.agora && <Badge tone={x.agora.tom} dot>{x.agora.texto}</Badge>}</td>}
                        <td>{x.total ? <span className="visao-parte"><span aria-hidden className="trilho"><span style={{ width: `${(x.atendidos / x.total) * 100}%` }} /></span><span>{x.atendidos} de {x.total}{x.faltas > 0 && `, ${x.faltas} ${x.faltas === 1 ? 'falta' : 'faltas'}`}</span></span> : 'Sem consultas'}</td>
                        <td className="so-largo hora">{x.proximo ? horaCurta(x.proximo) : ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          <Card>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 14 }}><h2 className="inicio-h2" style={{ flex: 1 }}>Este mês</h2><button type="button" className="inicio-link" onClick={() => ir('/relatorios')}>Ver relatórios</button></div>
            {!m ? <SkeletonBloco altura={220} /> : <>
              <dl className="visao-mes">
                <div><dt>Consultas feitas</dt><dd>{txt(m.atual.realizados)}</dd><dd className="apoio">{textoVariacao(variacao(m.atual.realizados, m.antes.realizados), BASE)}</dd></div>
                <div><dt>Faltas</dt><dd>{pctTxt(taxaDe(m.atual))}</dd><dd className="apoio">{textoVariacao(variacao(taxaDe(m.atual), taxaDe(m.antes), true), BASE)}</dd></div>
                <div><dt>Pacientes novos</dt><dd>{txt(m.atual.novos)}</dd><dd className="apoio">{textoVariacao(variacao(m.atual.novos, m.antes.novos), BASE)}</dd></div>
              </dl>
              {meses.some(x => x.valor) ? <><h3 className="visao-h3">Consultas feitas por mês</h3><Colunas titulo="Consultas feitas por mês, nos últimos 6 meses" altura={170} destaque={meses.length - 1} itens={meses} /></>
                : <p className="visao-apoio">O gráfico dos últimos meses aparece depois das primeiras consultas concluídas.</p>}
            </>}
          </Card>
        </div>

        <aside className="inicio-lado">
          <PrimeirosPassos passos={passos} onAbrir={() => ir('/primeiros-passos')} />
          <Card>
            <h2 className="inicio-h2" style={{ marginBottom: 8 }}>Precisa de você</h2>
            {!p ? <SkeletonBloco altura={120} /> : itens.length
              ? itens.map(i => <Pendencia key={i.texto} icone={i.icone} texto={i.texto} apoio={i.apoio} n={i.n} onClick={i.rota ? () => ir(i.rota!) : undefined} />)
              : <p className="visao-apoio">Nada esperando por você agora.</p>}
          </Card>
          <SofiaNoWhatsApp onAbrir={() => ir('/chat')} />
          {c && totalCreditos !== null && (
            <Card>
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: 10 }}><h2 className="inicio-h2" style={{ flex: 1 }}>Créditos de IA</h2><button type="button" className="inicio-link" onClick={() => ir('/planos')}>Ver plano</button></div>
              <div className="visao-creditos" data-pouco={pouco || undefined}><span aria-hidden className="trilho"><span style={{ width: `${totalCreditos ? Math.min(100, ((c.disponivel || 0) / totalCreditos) * 100) : 0}%` }} /></span></div>
              <p className="visao-apoio">{fmtCreditos(c.disponivel || 0)} de {fmtCreditos(totalCreditos)} disponíveis este mês.{pouco && ' Está acabando.'}</p>
            </Card>
          )}
        </aside>
      </div>
    </div>
  )
}

const Abre = ({ rota, children }: { rota: () => void; children: React.ReactNode }) => <button type="button" className="visao-abre" onClick={rota}>{children}</button>

const CSS = `
.visao { display: flex; flex-direction: column; gap: 16px; }
.visao-abre { display: block; width: 100%; min-width: 0; padding: 0; border: 0; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; border-radius: 16px; }
.visao-abre .rel-numero { height: 100%; transition: border-color .15s; } .visao-abre:hover .rel-numero { border-color: var(--azul); }
.visao .rel-numeros { grid-template-columns: repeat(auto-fit,minmax(170px,1fr)); }
.visao .trilho { display: block; height: 6px; border-radius: 99px; background: rgba(20,30,50,.08); overflow: hidden; } .visao .trilho span { display: block; height: 100%; border-radius: 99px; background: var(--azul); }
.visao-parte { display: flex; align-items: center; gap: 12px; font-variant-numeric: tabular-nums; } .visao-parte .trilho { width: 72px; flex-shrink: 0; }
.visao-mes { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 16px; margin: 0 0 22px; }
.visao-mes dt { font-size: 13px; color: var(--texto-2); } .visao-mes dd { margin: 4px 0 0; font-size: 24px; font-weight: 600; letter-spacing: -.02em; line-height: 1.3; font-variant-numeric: tabular-nums; }
.visao-mes dd.apoio { margin: 0; font-size: 12.5px; font-weight: 400; letter-spacing: 0; line-height: 1.45; color: var(--texto-3); }
.visao-h3 { margin: 0 0 16px; font-size: 13px; font-weight: 400; color: var(--texto-2); }
.visao-apoio { margin: 0; font-size: 13px; line-height: 1.5; color: var(--texto-3); }
.visao-creditos { margin-bottom: 10px; } .visao-creditos[data-pouco] .trilho span { background: var(--atencao); }
@media (max-width: 760px) { .visao .rel-numeros { grid-template-columns: repeat(2,minmax(0,1fr)); } .visao-parte .trilho { display: none; } }
@media (max-width: 520px) { .visao-mes { grid-template-columns: minmax(0,1fr); gap: 12px; } }
`
