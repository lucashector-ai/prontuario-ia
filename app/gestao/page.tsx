'use client'
/**
 * Painel do gestor — como o atendimento está andando: espera, duração da consulta,
 * faltas, horários de pico, desempenho por médico, por onde o paciente chegou e a
 * triagem. Termina em sugestões práticas com atalho. ?demo=1 mostra dados de exemplo.
 */
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarX, Clock, RotateCw, Settings2, Timer, Users } from '@/components/icones'
import { usePageHeader } from '@/components/shell/header-context'
import { Avatar, Button, Card, EmptyState, SegmentedControl, Select } from '@/components/ui'
import { AbasRelatorios } from '@/components/relatorios/AbasRelatorios'
import { EstiloRelatorios, Numero, Numeros, SkeletonBloco, nf } from '@/components/relatorios/comuns'
import { Colunas, Linhas } from '@/components/relatorios/graficos'
import { carregarIndicadores, ehDemo, type Indicadores } from '@/lib/atendimento/cliente'
import { RISCOS, hojeSP } from '@/lib/atendimento/comum'
import { esperaTexto } from '@/components/atendimento/partes'

type Periodo = 'hoje' | '7' | '30' | '90'
const ORIGEM: Record<string, string> = { recepcao: 'Recepção', whatsapp: 'WhatsApp', totem: 'Totem', encaixe: 'Encaixe' }
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function intervalo(p: Periodo) {
  const ate = hojeSP()
  if (p === 'hoje') return { de: ate, ate }
  const d = new Date(ate + 'T12:00:00'); d.setDate(d.getDate() - (Number(p) - 1))
  return { de: d.toISOString().slice(0, 10), ate }
}
const min = (v: number | null) => (v === null ? 'Sem dados' : v < 1 ? 'menos de 1 min' : esperaTexto(v))

export default function GestaoPage() {
  const router = useRouter()
  usePageHeader('Relatórios', 'Atendimento do dia')
  const [periodo, setPeriodo] = useState<Periodo>('7')
  const [medicoId, setMedicoId] = useState('')
  const [dados, setDados] = useState<Indicadores | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    try { const s = localStorage.getItem('c360-gestao-periodo') as Periodo; if (s) setPeriodo(s) } catch {}
  }, [])
  useEffect(() => {
    setCarregando(true); setErro('')
    carregarIndicadores({ ...intervalo(periodo), medico_id: medicoId || undefined })
      .then(setDados).catch(e => setErro(e.message)).finally(() => setCarregando(false))
  }, [periodo, medicoId, tentativa])
  const trocarPeriodo = (p: Periodo) => { setPeriodo(p); try { localStorage.setItem('c360-gestao-periodo', p) } catch {} }

  const r = dados?.resumo
  const sugestoes = useMemo(() => dados ? gerarSugestoes(dados) : [], [dados])
  const ir = (url: string) => router.push(url + (ehDemo() ? (url.includes('?') ? '&' : '?') + 'demo=1' : ''))

  const horas = dados?.porHora || [], iPico = horas.findIndex(h => h.hora === dados?.pico)
  const chegadas = (n: number) => `${nf(n)} ${n === 1 ? 'chegada' : 'chegadas'}`
  const origem = Object.entries(dados?.porOrigem || {}).sort((a, b) => b[1] - a[1])
  const pct = (n: number, total: number) => `${Math.round((n / Math.max(1, total)) * 100)}%`
  const totalOrigem = origem.reduce((s, [, n]) => s + n, 0), totalRisco = RISCOS.reduce((s, x) => s + (dados?.porRisco[x.valor] || 0), 0)
  const maiorEspera = Math.max(...(dados?.porMedico || []).map(x => x.espera ?? 0))

  return (
    <div className="c360-pagina" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <EstiloRelatorios />
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <AbasRelatorios ativa="dia" />
        <div style={{ flex: 1 }} />
        <SegmentedControl value={periodo} onChange={trocarPeriodo} options={[{ value: 'hoje', label: 'Hoje' }, { value: '7', label: '7 dias' }, { value: '30', label: '30 dias' }, { value: '90', label: '90 dias' }]} />
        {(dados?.porMedico.length || 0) > 1 || medicoId ? (
          <Select value={medicoId} onChange={e => setMedicoId(e.target.value)} style={{ width: 'auto', minWidth: 190, minHeight: 34, padding: '6px 12px', fontSize: 13 }} aria-label="Médico">
            <option value="">Todos os médicos</option>
            {(dados?.porMedico || []).map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </Select>
        ) : null}
      </div>

      {erro ? (
        <Card><EmptyState icon={Settings2} titulo="Os números não carregaram" descricao={erro} acao={<Button variant="secondary" icon={RotateCw} onClick={() => setTentativa(t => t + 1)}>Tentar de novo</Button>} /></Card>
      ) : <>
        <Numeros>
          <Numero label="Atendidos" valor={nf(r?.atendidos ?? 0)} icon={Users} apoio={`de ${chegadas(r?.chegadas ?? 0)}`} carregando={carregando} />
          <Numero label="Espera até o médico" valor={min(r?.esperaMedia ?? null)} icon={Clock} apoio={r?.esperaMediana == null ? 'média do período' : `metade espera até ${min(r.esperaMediana)}`} carregando={carregando} />
          <Numero label="Duração da consulta" valor={min(r?.consultaMedia ?? null)} icon={Timer} apoio="média do período" carregando={carregando} />
          <Numero label="Faltas" valor={r?.taxaFaltas == null ? 'Sem dados' : `${r.taxaFaltas}%`} icon={CalendarX} apoio={`${nf(r?.faltas ?? 0)} de ${nf(r?.agendados ?? 0)} agendados`} carregando={carregando} />
        </Numeros>

        {!carregando && sugestoes.length > 0 && (
          <Card titulo="O que dá para melhorar">
            <ul style={{ listStyle: 'none', margin: '-6px 0 -8px', padding: 0 }}>
              {sugestoes.map((s, i) => (
                <li key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px 16px', flexWrap: 'wrap', minHeight: 47, padding: '6px 0', boxSizing: 'border-box', borderTop: i ? '1px solid var(--linha)' : 0 }}>
                  <span style={{ flex: '1 1 260px', lineHeight: 1.5 }}>{s.texto}</span>
                  {s.acao && <Button size="sm" variant="secondary" onClick={() => ir(s.acao!.url)}>{s.acao.label}</Button>}
                </li>
              ))}
            </ul>
          </Card>
        )}

        <div className="rel-duas">
          <Card titulo="Chegadas por hora" acao={dados?.pico != null && !carregando && <span style={{ color: 'var(--texto-2)' }}>Mais cheio às {dados.pico}h</span>}>
            {carregando ? <SkeletonBloco altura={150} /> : !horas.some(h => h.chegadas) ? <Vazio /> : (
              <Colunas titulo="Chegadas por hora" altura={160} destaque={iPico < 0 ? undefined : iPico} itens={horas.map(h => ({ rotulo: `${h.hora}h`, valor: h.chegadas, dica: `${h.hora}h: ${chegadas(h.chegadas)}` }))} />
            )}
          </Card>
          <Card titulo="Espera média por hora de chegada" acao={<span style={{ color: 'var(--texto-2)' }}>em minutos</span>}>
            {carregando ? <SkeletonBloco altura={150} /> : !horas.some(h => h.esperaMedia) ? <Vazio /> : (
              <Colunas titulo="Espera média, em minutos, por hora de chegada" altura={160} itens={horas.map(h => ({ rotulo: `${h.hora}h`, valor: h.esperaMedia ?? 0, dica: h.esperaMedia === null ? `${h.hora}h: sem chegadas` : `${h.hora}h: ${min(h.esperaMedia)} de espera` }))} />
            )}
          </Card>
        </div>

        <Card titulo="Por médico">
          {carregando ? <SkeletonBloco altura={120} /> : !dados?.porMedico.length ? <Vazio /> : (
            <div style={{ overflowX: 'auto', margin: '0 -8px' }}>
              <table className="rel-tabela">
                <thead><tr><th>Nome</th><th>Atendidos</th><th>Espera</th><th className="so-largo">Consulta</th><th>Faltas</th><th className="so-largo">Retornos pedidos</th></tr></thead>
                <tbody>
                  {dados.porMedico.map(m => {
                    const pior = dados.porMedico.length > 1 && m.espera !== null && m.espera > 0 && m.espera === maiorEspera
                    return (
                      <tr key={m.id}>
                        <td><span style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 500 }}><span className="so-largo" style={{ display: 'inline-flex' }}><Avatar nome={m.nome.replace(/^(Dr|Dra)\.?\s+/i, '')} size={28} /></span>{m.nome}</span></td>
                        <td>{nf(m.atendidos)}</td>
                        <td>{min(m.espera)}{pior && <span className="suave so-largo" style={{ fontSize: 12.5 }}> (a maior)</span>}</td>
                        <td className="so-largo">{min(m.consulta)}</td>
                        <td>{nf(m.faltas)}{m.agendados ? <span className="suave"> ({pct(m.faltas, m.agendados)})</span> : null}</td>
                        <td className="so-largo">{nf(m.retornos)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="rel-duas">
          <Card titulo="Por onde o paciente chegou">
            {carregando ? <SkeletonBloco altura={120} /> : !totalOrigem ? <Vazio /> : <Linhas itens={origem.map(([k, v]) => ({ rotulo: ORIGEM[k] || k, valor: v, apoio: pct(v, totalOrigem) }))} />}
          </Card>
          <Card titulo="Classificação de risco">
            {carregando ? <SkeletonBloco altura={120} /> : !totalRisco
              ? <p className="rel-apoio" style={{ margin: 0 }}>Nenhuma triagem no período. A triagem é ligada em Configurações, Clínica, Recepção e painel.</p>
              : <Linhas itens={RISCOS.map(x => ({ rotulo: x.label, valor: dados?.porRisco[x.valor] || 0, apoio: pct(dados?.porRisco[x.valor] || 0, totalRisco), ponto: x.cor }))} />}
          </Card>
          <Card titulo="Dias da semana">
            {carregando ? <SkeletonBloco altura={150} /> : !dados?.porDiaSemana.some(d => d.chegadas) ? <Vazio /> : (
              <Colunas titulo="Chegadas por dia da semana" altura={160} itens={dados.porDiaSemana.map(d => ({ rotulo: DIAS[d.dia], valor: d.chegadas, dica: `${DIAS[d.dia]}: ${chegadas(d.chegadas)}` }))} />
            )}
          </Card>
          <Card titulo="Retornos e balcão">
            <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '20px 16px', margin: 0 }}>
              <Mini titulo="Retornos pedidos" valor={nf(r?.retornosPedidos ?? 0)} detalhe={r?.retornosPedidos ? `${pct(r.retornosAgendados || 0, r.retornosPedidos)} já agendados` : 'nenhum no período'} />
              <Mini titulo="Saídas pendentes" valor={nf(r?.saidasPendentes ?? 0)} detalhe="esperando a recepção" />
              <Mini titulo="Senhas de balcão" valor={nf(r?.balcaoSenhas ?? 0)} detalhe={r?.balcaoEspera == null ? 'sem espera registrada' : `espera média de ${min(r.balcaoEspera)}`} />
              <Mini titulo="Não vieram ao chamado" valor={nf(r?.naoAtenderamChamada ?? 0)} detalhe="chamados na sala de espera" />
            </dl>
          </Card>
        </div>
      </>}
    </div>
  )
}

function gerarSugestoes(d: Indicadores) {
  const l: { texto: string; acao?: { label: string; url: string } }[] = []
  const r = d.resumo
  if (d.pico !== null && d.porHora.length) {
    const pico = d.porHora.find(h => h.hora === d.pico)
    if (pico && pico.esperaMedia && pico.esperaMedia >= 20) l.push({ texto: `Às ${d.pico}h chegam mais pacientes e a espera passa de ${pico.esperaMedia} min. Vale espalhar os horários da agenda ou reforçar a recepção nesse horário.`, acao: { label: 'Ver agenda', url: '/agenda' } })
  }
  const ms = d.porMedico.filter(m => m.espera !== null)
  if (ms.length > 1) {
    const pior = [...ms].sort((a, b) => (b.espera || 0) - (a.espera || 0))[0]
    const media = r.esperaMedia || 0
    if ((pior.espera || 0) >= media + 8) l.push({ texto: `Os pacientes de ${pior.nome} esperam ${pior.espera} min em média (a clínica: ${media} min). Pode ser agenda apertada ou consultas mais longas (${pior.consulta === null ? 'sem duração registrada' : `${pior.consulta} min`}).` })
  }
  if ((r.taxaFaltas || 0) >= 10) l.push({ texto: `${r.taxaFaltas}% dos agendados faltaram. A confirmação automática pelo WhatsApp 24h antes costuma reduzir bastante as faltas.`, acao: { label: 'Ver automações', url: '/minha-clinica?aba=automacoes' } })
  if (r.retornosPedidos && r.retornosAgendados / r.retornosPedidos < 0.8) l.push({ texto: `${r.retornosPedidos - r.retornosAgendados} retornos pedidos pelos médicos ainda não foram agendados.`, acao: { label: 'Ver retornos', url: '/retornos' } })
  if (r.saidasPendentes > 0) l.push({ texto: r.saidasPendentes === 1 ? '1 paciente saiu do consultório com algo para a recepção resolver.' : `${r.saidasPendentes} pacientes saíram do consultório com algo para a recepção resolver.`, acao: { label: 'Abrir recepção', url: '/atendimento/saidas' } })
  return l
}

function Vazio() { return <p className="rel-apoio" style={{ margin: 0, padding: '24px 0', textAlign: 'center' }}>Sem dados no período.</p> }

function Mini({ titulo, valor, detalhe }: { titulo: string; valor: React.ReactNode; detalhe: string }) {
  return (
    <div style={{ minWidth: 0 }}>
      <dt style={{ fontSize: 13, color: 'var(--texto-2)' }}>{titulo}</dt>
      <dd style={{ margin: '2px 0 0', fontSize: 21, fontWeight: 600, letterSpacing: '-.02em' }}>{valor}</dd>
      <dd style={{ margin: 0, fontSize: 12.5, color: 'var(--texto-3)' }}>{detalhe}</dd>
    </div>
  )
}
