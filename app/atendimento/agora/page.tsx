'use client'
/**
 * Agora: a clínica neste momento, numa tela só. Salas em cima, o caminho do paciente em colunas
 * (vão chegar, balcão, triagem, aguardando, em consulta, na saída) e, ao lado, o que está na TV e o que precisa de alguém.
 * Daqui a recepção confirma chegadas; quem chama é o médico ou a triagem, nas telas deles.
 */
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { AlarmClock, ArrowRight, CircleAlert, CircleCheck, CircleDot, Circle, Clock, DoorOpen, HeartPulse, MessageCircle, MonitorPlay, Ticket, TriangleAlert, UserCheck } from '@/components/icones'
import type { LucideIcon } from '@/components/icones'
import { usePageHeader } from '@/components/shell/header-context'
import { AcoesDoCabecalho, Avatar, Button, Card, EmptyState, Icon } from '@/components/ui'
import { useFila } from '@/lib/atendimento/useFila'
import { abrirFicha, carregarConfig, ehDemo, type Config } from '@/lib/atendimento/cliente'
import { SEM_PECAS, minutosDesde, nomeNoPainel, ordenarFila, type Atendimento, type Esperado, type Prioridade } from '@/lib/atendimento/comum'
import { PERFIS_DO_POSTO, perfilAtual, type Perfil } from '@/lib/atendimento/posto'
import { SeloPrioridade, SeloRisco, SenhaChip, esperaTexto, horaCurta } from '@/components/atendimento/partes'
import { MedicosAgora } from '@/components/atendimento/blocos'
import { FluxoChegada, type PassoChegada } from '@/components/atendimento/chegada'
import { useChatNaoLidas } from '@/components/shell/useChatNaoLidas'

type Cartao = { id: string; pacienteId: string | null; titulo: string; linha: string; tempo: string; alerta?: boolean; senha?: string; risco?: string | null; prioridade?: Prioridade; esperado?: Esperado; saida?: string; balcao?: boolean }
type Coluna = { id: string; titulo: string; icone: LucideIcon; cor: string; vazio: string; itens: Cartao[] }
const LIMITE = 6
const ha = (min: number) => min < 1 ? 'agora' : `há ${esperaTexto(min)}`
// O consultório do médico já vem preenchido na chegada: na triagem, quem chamou foi a triagem
const ondeChamou = (a: Atendimento) => ['aguardando_triagem', 'em_triagem'].includes(a.status) ? 'Triagem' : a.status === 'aguardando' && a.risco ? 'Triagem' : a.consultorio?.nome || (a.status === 'aguardando' ? 'Triagem' : 'Consultório')
const curto = (nome?: string | null) => nome?.split(' ').slice(0, 2).join(' ') || 'Paciente'

export default function AgoraPage() {
  const { fila, carregando, erro, recarregar } = useFila(null)
  const [config, setConfig] = useState<Config | null>(null)
  const [agora, setAgora] = useState(Date.now())
  const [demo, setDemo] = useState('')
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const recebe = perfil === 'gestor' || perfil === 'recepcao'
  const [passo, setPasso] = useState<PassoChegada | null>(null)
  const [abertas, setAbertas] = useState<string[]>([])
  const mensagens = useChatNaoLidas()

  useEffect(() => {
    carregarConfig().then(setConfig).catch(() => {})
    setDemo(ehDemo() ? '?demo=1' : '')
    setPerfil(perfilAtual())
    const t = setInterval(() => setAgora(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  const pecas = fila?.pecas || SEM_PECAS
  const setor = pecas.tv ? config?.setores.find(s => s.ativo) : undefined
  const colunas = useMemo<Coluna[]>(() => {
    const at = fila?.atendimentos || []
    const triagem = ordenarFila(at.filter(a => a.status === 'aguardando_triagem' || a.status === 'em_triagem'))
    const espera = ordenarFila(at.filter(a => a.status === 'aguardando' || a.status === 'chamado'))
    const cols: Coluna[] = [
      { id: 'chegar', titulo: 'Vão chegar', icone: Circle, cor: 'var(--icone)', vazio: 'Todos já chegaram', itens: [...(fila?.esperados || [])].sort((a, b) => a.data_hora.localeCompare(b.data_hora)).map(e => {
        const falta = Math.round((new Date(e.data_hora).getTime() - agora) / 60000)
        return { id: e.id, pacienteId: e.paciente?.id || null, titulo: curto(e.paciente?.nome), linha: [horaCurta(e.data_hora), e.medico?.nome].filter(Boolean).join(', '), esperado: e,
          tempo: falta > 0 ? `em ${esperaTexto(falta)}` : falta < -1 ? `há ${esperaTexto(-falta)}` : 'agora', alerta: falta < -15 }
      }) },
      { id: 'balcao', titulo: 'No balcão', icone: Ticket, cor: 'var(--icone)', vazio: '', itens: (fila?.balcao || []).map(b => {
        const min = minutosDesde(b.criado_em, agora)
        return { id: b.id, pacienteId: null, senha: b.senha, prioridade: b.prioridade, titulo: b.motivo === 'sem_cpf' ? 'Não sabia o CPF' : 'Sem horário', balcao: true,
          linha: b.status === 'chamado' ? `Chamada${b.guiche ? `, ${b.guiche}` : ''}` : b.origem === 'totem' ? 'Senha do totem' : 'Senha do balcão', tempo: ha(min), alerta: b.status === 'aguardando' && min > 10 }
      }) },
      { id: 'triagem', titulo: 'Na triagem', icone: HeartPulse, cor: 'var(--icone)', vazio: 'Ninguém', itens: triagem.map(a => ({
        id: a.id, pacienteId: a.paciente_id, senha: a.senha, risco: a.risco, prioridade: a.prioridade, titulo: curto(a.paciente?.nome), linha: a.status === 'em_triagem' ? 'Em triagem' : a.medico?.nome || '', tempo: ha(minutosDesde(a.chegada_em, agora)),
      })) },
      { id: 'espera', titulo: 'Aguardando', icone: Clock, cor: 'var(--atencao-ponto)', vazio: 'Ninguém esperando', itens: espera.map(a => {
        const min = minutosDesde(a.chegada_em, agora)
        return { id: a.id, pacienteId: a.paciente_id, senha: a.senha, risco: a.risco, prioridade: a.prioridade, titulo: curto(a.paciente?.nome), alerta: min >= 10,
          linha: a.status === 'chamado' ? `Chamado${a.consultorio ? `, ${a.consultorio.nome}` : ''}` : [a.horario_previsto ? horaCurta(a.horario_previsto) : null, a.medico?.nome].filter(Boolean).join(', '), tempo: ha(min) }
      }) },
      { id: 'consulta', titulo: 'Em consulta', icone: CircleDot, cor: 'var(--azul)', vazio: 'Nenhuma consulta agora', itens: at.filter(a => a.status === 'em_atendimento').map(a => ({
        id: a.id, pacienteId: a.paciente_id, senha: a.senha, titulo: curto(a.paciente?.nome), linha: a.medico?.nome || '', tempo: ha(minutosDesde(a.inicio_em, agora)),
      })) },
      { id: 'saida', titulo: 'Na saída', icone: CircleCheck, cor: 'var(--ok-ponto)', vazio: 'Nada para resolver', itens: (fila?.saidas || []).map(s => ({
        id: s.id, pacienteId: s.paciente_id, senha: s.senha, titulo: curto(s.paciente?.nome), linha: s.medico?.nome || '', tempo: ha(minutosDesde(s.fim_em, agora)), saida: s.id,
      })) },
    ]
    return cols.filter(c => c.itens.length || (c.id !== 'balcao' && (c.id !== 'triagem' || fila?.pecas.triagem)))
  }, [fila, agora])

  const precisa = useMemo(() => {
    if (!fila) return []
    const l: { icon: LucideIcon; cor: string; texto: string; href: string }[] = []
    const urg = fila.atendimentos.filter(a => (a.risco === 'vermelho' || a.risco === 'laranja') && ['aguardando_triagem', 'em_triagem', 'aguardando', 'chamado'].includes(a.status))
    urg.forEach(a => l.push({ icon: TriangleAlert, cor: 'var(--erro)', texto: `${a.paciente?.nome?.split(' ')[0] || 'Paciente'} tem risco ${a.risco} e espera ${a.medico?.nome || 'o médico'}`, href: perfil === 'medico' ? '/atendimento/consultorio' : '/atendimento/triagem' }))
    const atrasados = fila.esperados.filter(e => agora - new Date(e.data_hora).getTime() > 15 * 60e3).length
    if (atrasados) l.push({ icon: AlarmClock, cor: 'var(--atencao)', texto: `${atrasados} ${atrasados > 1 ? 'agendados passaram' : 'agendado passou'} 15 min do horário. Confirme se ${atrasados > 1 ? 'vêm' : 'vem'}`, href: '/atendimento/recepcao' })
    const saidas = (fila.saidas || []).length
    if (saidas) l.push({ icon: DoorOpen, cor: 'var(--atencao)', texto: `${saidas} ${saidas > 1 ? 'saídas' : 'saída'} do consultório para resolver`, href: '/atendimento/saidas' })
    const balcao = (fila.balcao || []).filter(b => b.status === 'aguardando' && minutosDesde(b.criado_em, agora) > 10).length
    if (balcao) l.push({ icon: Ticket, cor: 'var(--atencao)', texto: `${balcao} ${balcao > 1 ? 'senhas esperam' : 'senha espera'} no balcão há mais de 10 min`, href: '/atendimento/recepcao' })
    if (config?.consultorios.length) fila.medicos.filter(m => !m.consultorio_id && fila.atendimentos.some(a => a.medico_id === m.id && a.status === 'aguardando'))
      .forEach(m => l.push({ icon: CircleAlert, cor: 'var(--atencao)', texto: `${m.nome} tem gente esperando e ainda não abriu a sala`, href: '/atendimento/recepcao' }))
    if (mensagens && perfil !== 'enfermagem') l.push({ icon: MessageCircle, cor: 'var(--icone)', texto: `${mensagens} ${mensagens > 1 ? 'conversas sem resposta' : 'conversa sem resposta'}`, href: '/chat' })
    // Só o que esta pessoa pode resolver: enfermagem não abre a recepção, médico não confirma chegada
    const pode = (href: string) => { const p = href.split('/atendimento/')[1] as keyof typeof PERFIS_DO_POSTO | undefined; return !p || !perfil || PERFIS_DO_POSTO[p].includes(perfil) }
    return l.filter(x => pode(x.href))
  }, [fila, agora, mensagens, config, perfil])

  const dia = useMemo(() => {
    const at = fila?.atendimentos || []
    const media = (xs: number[]) => xs.length ? Math.round(xs.reduce((x, y) => x + y, 0) / xs.length) : null
    const fin = at.filter(a => a.status === 'finalizado')
    return {
      atendidos: fin.length, ausentes: at.filter(a => a.status === 'ausente').length,
      espera: media(fin.filter(a => a.inicio_em).map(a => (new Date(a.inicio_em!).getTime() - new Date(a.chegada_em).getTime()) / 60000)),
      aguardando: at.filter(a => a.status === 'aguardando').length,
      chamadas: at.filter(a => a.chamado_em).sort((a, b) => b.chamado_em!.localeCompare(a.chamado_em!)),
    }
  }, [fila])

  usePageHeader('Fila e salas', !fila ? 'A clínica neste momento'
    : `${dia.aguardando === 0 ? 'Ninguém aguardando' : dia.aguardando === 1 ? '1 pessoa aguardando' : `${dia.aguardando} pessoas aguardando`}${dia.espera !== null ? `, espera média de ${esperaTexto(Math.max(1, dia.espera))}` : ''}`)

  if (erro?.faltaMigration) return <div className="c360-pagina"><Card><EmptyState icon={CircleAlert} titulo="O módulo de atendimento ainda não está ativo" descricao="A recepção e a fila precisam ser liberadas na sua conta. Fale com o suporte do Clinical 360 para liberar." /></Card></div>

  // Cada TV mostra só o próprio setor: o da sala que chamou ou, sem sala, o do atendimento
  const naTV = dia.chamadas.find(a => (config?.consultorios.find(c => c.id === a.consultorio_id)?.setor_id || a.setor_id) === setor?.id)
  // Senha de balcão também vai para a TV (sem setor, vai para o primeiro)
  const balcaoNaTV = (fila?.balcao || []).filter(b => b.status === 'chamado' && b.chamado_em && (!b.setor_id || b.setor_id === setor?.id)).sort((a, b) => b.chamado_em!.localeCompare(a.chamado_em!))[0]
  const mostraBalcao = !!balcaoNaTV && (!naTV || balcaoNaTV.chamado_em! > naTV.chamado_em!)
  const abrirTV = () => window.open(`/painel/${setor!.painel_token}${demo}`, '_blank')

  return (
    <div className="c360-pagina atd-duas" data-cheio={colunas.length > 4 || undefined}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <AcoesDoCabecalho>
        {setor && <Button className="atd-so-largo" variant="secondary" icon={MonitorPlay} onClick={abrirTV}>Painel da TV</Button>}
        {recebe && <Button icon={UserCheck} disabled={!fila} onClick={() => setPasso({ tipo: 'lista' })}>Paciente chegou</Button>}
      </AcoesDoCabecalho>

      <div className="atd-coluna">
        {fila && fila.medicos.length > 0 && <MedicosAgora fila={fila} config={config} agora={agora} />}
        {erro && <Card><EmptyState icon={CircleAlert} titulo="A fila não atualizou" descricao="Confira a conexão com a internet e tente de novo." acao={<Button variant="secondary" onClick={recarregar}>Tentar de novo</Button>} /></Card>}

        <div className="quadro" style={{ '--n': colunas.length } as React.CSSProperties}>
          {colunas.map(c => {
            const tudo = abertas.includes(c.id)
            return (
              <section key={c.id} className="quadro-coluna" aria-label={`${c.titulo}, ${c.itens.length}`}>
                <h2><c.icone size={17} strokeWidth={1.8} color={c.cor} aria-hidden />{c.titulo}<span>{c.itens.length}</span></h2>
                {carregando && !fila ? <span className="c360-skel" style={{ height: 96, borderRadius: 12 }} />
                  : !c.itens.length ? <p>{c.vazio}</p>
                  : (tudo ? c.itens : c.itens.slice(0, LIMITE)).map(it => (
                    <article key={it.id}>
                      <button type="button" className="quem" disabled={!it.pacienteId} onClick={() => abrirFicha(it.pacienteId)} title={it.pacienteId ? 'Abrir a ficha' : undefined}>
                        {it.balcao ? <SenhaChip senha={it.senha!} /> : <Avatar nome={it.titulo} size={28} />}
                        <span><b>{it.titulo}</b><span>{it.linha}</span></span>
                      </button>
                      {(it.risco || (it.prioridade && it.prioridade !== 'normal')) && <div className="selos"><SeloRisco risco={it.risco} />{it.prioridade && <SeloPrioridade prioridade={it.prioridade} />}</div>}
                      <div className="pe">
                        <span data-alerta={it.alerta || undefined}>{it.tempo}</span>
                        {it.esperado && recebe ? <button type="button" className="atd-acao" onClick={() => setPasso({ tipo: 'conferir', esperado: it.esperado! })} aria-label={`${it.titulo} chegou`}>Chegou</button>
                          : it.saida ? <Link className="atd-acao" href={`/atendimento/saidas${demo ? demo + '&' : '?'}saida=${it.saida}`} aria-label={`Resolver a saída de ${it.titulo}`}>Resolver</Link>
                          : it.balcao && recebe ? <Link className="atd-acao" href={'/atendimento/recepcao' + demo} aria-label={`Atender a senha ${it.senha}`}>Atender</Link>
                          : it.senha && <span className="senha">{it.senha}</span>}
                      </div>
                    </article>
                  ))}
                {c.itens.length > LIMITE && <button type="button" className="atd-link" aria-expanded={tudo} onClick={() => setAbertas(a => tudo ? a.filter(x => x !== c.id) : [...a, c.id])}>{tudo ? 'Mostrar menos' : `Ver mais ${c.itens.length - LIMITE}`}</button>}
              </section>
            )
          })}
        </div>
      </div>

      <aside className="atd-coluna">
        {setor && (
          <Card>
            <h2 className="tit">TV da recepção</h2>
            <div className="tv" aria-live="polite">
              <span className="topo"><span>{setor.nome}</span><span>{horaCurta(new Date(agora).toISOString())}</span></span>
              {mostraBalcao ? <><span>{balcaoNaTV.guiche || 'Recepção'}</span><b>{balcaoNaTV.senha}</b></>
                : naTV ? <><span>{ondeChamou(naTV)}</span><b>{nomeNoPainel(naTV.paciente?.nome, setor.painel_exibicao) || naTV.senha}</b><span>{naTV.medico?.nome}</span></>
                : <b className="menor">Ninguém foi chamado ainda</b>}
            </div>
            <Button block variant="secondary" icon={MonitorPlay} onClick={abrirTV}>Abrir a TV</Button>
          </Card>
        )}
        <Card>
          <h2 className="tit">Precisa de alguém</h2>
          {!precisa.length ? <p className="atd-apoio" style={{ margin: 0 }}>Tudo em ordem por enquanto.</p> : precisa.map((p, i) => (
            <Link key={i} className="precisa" href={p.href + demo}><Icon icon={p.icon} size={18} color={p.cor} /><span>{p.texto}</span><ArrowRight size={14} aria-hidden /></Link>
          ))}
        </Card>
        {dia.chamadas.length > 1 && (
          <Card>
            <h2 className="tit">Últimas chamadas</h2>
            <ul className="chamadas">{dia.chamadas.slice(0, 5).map(a => <li key={a.id}><time dateTime={a.chamado_em!}>{horaCurta(a.chamado_em)}</time><span>{curto(a.paciente?.nome)}</span><span>{ondeChamou(a)}</span></li>)}</ul>
          </Card>
        )}
        <Card>
          <div className="atd-entre" style={{ marginBottom: 14 }}><h2 className="tit" style={{ margin: 0 }}>Hoje até agora</h2>{perfil === 'gestor' && <Link className="atd-link" href={'/relatorios?aba=atendimento' + (demo ? '&demo=1' : '')}>Ver relatório</Link>}</div>
          <div className="atd-numeros">
            <div><b>{fila ? dia.atendidos : ''}</b><span>{dia.atendidos === 1 ? 'atendido' : 'atendidos'}</span></div>
            <div><b>{fila ? dia.ausentes : ''}</b><span>não apareceram</span></div>
            {dia.espera !== null && <div><b>{esperaTexto(Math.max(1, dia.espera))}</b><span>espera média</span></div>}
          </div>
        </Card>
      </aside>

      <FluxoChegada passo={passo} setPasso={setPasso} fila={fila} config={config} onPronto={recarregar} />
    </div>
  )
}

const CSS = `
.quadro { display: grid; grid-template-columns: repeat(var(--n), minmax(188px, 1fr)); gap: 12px; align-items: start; overflow-x: auto; scrollbar-width: thin; }
.quadro-coluna { display: grid; grid-template-columns: minmax(0,1fr); gap: 8px; min-width: 0; padding: 8px; border-radius: 16px; background: var(--apagado); }
.quadro-coluna h2 { display: flex; align-items: center; gap: 8px; margin: 0; padding: 5px 6px 4px; font-size: 13.5px; font-weight: 500; white-space: nowrap; }
.quadro-coluna h2 span { min-width: 20px; height: 20px; box-sizing: border-box; padding: 0 5px; border: 1px solid var(--linha); border-radius: 6px; background: #fff; font-size: 12px; font-weight: 400; line-height: 18px; text-align: center; color: var(--texto-2); }
.quadro-coluna > p { margin: 0; padding: 4px 6px 10px; font-size: 13px; color: var(--texto-3); }
.quadro-coluna > .atd-link { justify-self: start; padding: 4px 6px; }
.quadro article { background: #fff; border: 1px solid var(--linha); border-radius: 12px; padding: 11px; min-width: 0; }
.quadro .quem { display: flex; align-items: center; gap: 10px; width: 100%; padding: 0; border: 0; background: none; font: inherit; color: var(--texto); text-align: left; cursor: pointer; border-radius: 8px; }
.quadro .quem:disabled { cursor: default; } .quadro .quem:not(:disabled):hover b { text-decoration: underline; text-underline-offset: 3px; }
.quadro .quem > span:last-child { min-width: 0; } .quadro .quem b, .quadro .quem span span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.quadro .quem b { font-weight: 500; line-height: 1.35; } .quadro .quem span span { font-size: 12.5px; line-height: 1.35; color: var(--texto-3); }
.quadro .selos { display: flex; flex-wrap: wrap; gap: 2px 12px; margin-top: 8px; }
.quadro .pe > :first-child { white-space: nowrap; }
.quadro .pe { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 28px; margin-top: 10px; font-size: 13px; color: var(--texto-3); }
.quadro .pe .atd-acao { height: 28px; } .quadro .pe [data-alerta] { color: var(--atencao); } .quadro .senha { font-variant-numeric: tabular-nums; }
.tit { margin: 0 0 12px; font-size: 15px; font-weight: 600; letter-spacing: -.011em; }
.tv { display: flex; flex-direction: column; min-height: 152px; box-sizing: border-box; margin-bottom: 12px; padding: 16px 18px; border-radius: 12px; background: var(--tela-azul); color: #fff; font-size: 13.5px; }
.tv .topo { display: flex; justify-content: space-between; gap: 10px; margin-bottom: auto; padding-bottom: 18px; }
.tv b { font-size: 25px; font-weight: 500; letter-spacing: -.035em; line-height: 1.2; overflow-wrap: anywhere; } .tv b.menor { font-size: 19px; letter-spacing: -.02em; }
.precisa { display: flex; align-items: center; gap: 12px; margin: 0 -8px; padding: 10px 8px; border-radius: 10px; font-size: 13.5px; line-height: 1.4; color: var(--texto); text-decoration: none; }
.precisa:hover { background: var(--apagado); } .precisa span { flex: 1; } .precisa > svg:last-child { color: var(--texto-3); flex: none; }
.chamadas { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
.chamadas li { display: grid; grid-template-columns: 38px minmax(0,1fr) auto; gap: 10px; } .chamadas time, .chamadas span:last-child { font-size: 13px; color: var(--texto-3); font-variant-numeric: tabular-nums; }
.chamadas span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (max-width: 1700px) { .atd-duas[data-cheio] { grid-template-columns: minmax(0,1fr); } .atd-duas[data-cheio] > aside { grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); align-items: start; } }
@media (max-width: 1100px) { .atd-duas > aside { grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); align-items: start; } }
@media (max-width: 860px) { .quadro .pe .atd-acao { height: 40px; } }
@media (max-width: 759px) { .quadro { grid-template-columns: minmax(0,1fr); overflow: visible; } }
`
