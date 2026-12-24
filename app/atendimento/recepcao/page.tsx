'use client'
/**
 * Recepção: o Início de quem recebe os pacientes.
 *   • "Paciente chegou" (cabeçalho): acha na agenda, confere os dados e confirma a chegada
 *   • quem está agendado hoje (chegada ou falta) e quem está na clínica (fila, quem foi chamado)
 *   • saídas do consultório e, se a clínica usa, senhas do balcão e recados na TV
 * Quem chama para a consulta é o médico, na tela dele. Sem TV, a recepção recebe o aviso para chamar. Atalhos: "/" busca, "N" novo atendimento. ?demo=1 usa dados de exemplo.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowUpDown, Megaphone, MonitorPlay, MonitorSpeaker, Printer, RotateCcw, Settings2, UserCheck, UserPlus, UserX, Users, XCircle } from '@/components/icones'
import { usePageHeader } from '@/components/shell/header-context'
import { AcoesDoCabecalho, Badge, Button, Card, Chip, EmptyState, Field, IconButton, Input, Modal, ModalAcoes, SearchInput, SegmentedControl, Select } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { useFila } from '@/lib/atendimento/useFila'
import { perfilAtual } from '@/lib/atendimento/posto'
import { avisarFila, chamarBalcao, concluirBalcao, publicarRecado, retirarAviso, carregarConfig, ehDemo, marcarFalta, mudar, type Config, type SenhaBalcao } from '@/lib/atendimento/cliente'
import { SEM_PECAS, minutosDesde, ordenarFila, prioridadePelaIdade, type Atendimento, type Esperado, type Prioridade } from '@/lib/atendimento/comum'
import { EscolhaPrioridade, SeloPrioridade, SeloRisco, SeloStatus, SenhaChip, esperaTexto, horaCurta, idade, imprimirSenha } from '@/components/atendimento/partes'
import { FluxoChegada, casaBusca, type PassoChegada } from '@/components/atendimento/chegada'
import { MedicosAgora, NomePaciente, SaindoDoConsultorio, cabecalho, linha, tituloCard } from '@/components/atendimento/blocos'

type FiltroAgenda = 'chegar' | 'atrasados'

export default function RecepcaoPage() {
  const router = useRouter()
  const { fila, carregando, erro, recarregar } = useFila()
  const [config, setConfig] = useState<Config | null>(null)
  const [busca, setBusca] = useState('')
  const [medicoFiltro, setMedicoFiltro] = useState('')
  const [filtroAgenda, setFiltroAgenda] = useState<FiltroAgenda>('chegar')
  const [passo, setPasso] = useState<PassoChegada | null>(null)
  const [mudarPrioridade, setMudarPrioridade] = useState<Atendimento | null>(null)
  const [recado, setRecado] = useState(false)
  const [agora, setAgora] = useState(() => Date.now())
  const [gestor, setGestor] = useState(false)
  useEffect(() => { setGestor(perfilAtual() === 'gestor') }, [])
  const buscaRef = useRef<HTMLInputElement>(null)

  useEffect(() => { carregarConfig().then(setConfig).catch(() => setConfig({ setores: [], consultorios: [], pecas: SEM_PECAS })) }, [])
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 30000); return () => clearInterval(t) }, [])

  // Atalhos de teclado
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement
      if (alvo?.closest('input, textarea, select, [role=dialog]') || e.metaKey || e.ctrlKey) return
      if (e.key === '/') { e.preventDefault(); buscaRef.current?.focus() }
      if (e.key.toLowerCase() === 'n' && fila) { e.preventDefault(); setPasso({ tipo: 'novo' }) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [fila])

  const nomeSetor = (id: string | null) => config?.setores.find(s => s.id === id)?.nome || null
  const mudou = () => { avisarFila(); recarregar() }

  const todosEsperados = useMemo(() => (fila?.esperados || [])
    .filter(e => (!medicoFiltro || e.medico_id === medicoFiltro) && casaBusca(busca, e.paciente?.nome, e.paciente?.telefone, e.paciente?.cpf)), [fila, medicoFiltro, busca])
  const atrasados = todosEsperados.filter(e => minutosDesde(e.data_hora, agora) > 15)
  const esperados = filtroAgenda === 'atrasados' ? atrasados : todosEsperados

  const naClinica = useMemo(() => {
    const ativos = (fila?.atendimentos || []).filter(a => ['aguardando_triagem', 'em_triagem', 'aguardando', 'chamado', 'em_atendimento', 'ausente'].includes(a.status)
      && (!medicoFiltro || a.medico_id === medicoFiltro) && casaBusca(busca, a.paciente?.nome, a.senha, a.paciente?.telefone))
    return {
      triagem: ordenarFila(ativos.filter(a => a.status === 'aguardando_triagem' || a.status === 'em_triagem')),
      agora: ativos.filter(a => a.status === 'chamado' || a.status === 'em_atendimento'),
      aguardando: ordenarFila(ativos.filter(a => a.status === 'aguardando')),
      ausentes: ativos.filter(a => a.status === 'ausente'),
    }
  }, [fila, medicoFiltro, busca])
  const totalNaClinica = naClinica.triagem.length + naClinica.agora.length + naClinica.aguardando.length + naClinica.ausentes.length
  const finalizados = (fila?.atendimentos || []).filter(a => a.status === 'finalizado' && (!medicoFiltro || a.medico_id === medicoFiltro))

  usePageHeader('Recepção', !fila ? 'Chegadas e fila de hoje'
    : `${fila.esperados.length ? `${fila.esperados.length} ainda ${fila.esperados.length === 1 ? 'vai' : 'vão'} chegar hoje` : 'Todos os agendados de hoje já chegaram'}`)

  const acao = async (a: Atendimento, para: 'cancelar' | 'voltar_fila') => {
    if (para === 'cancelar' && !(await confirmar({ titulo: `Tirar ${a.paciente?.nome?.split(' ')[0] || 'paciente'} da fila?`, mensagem: 'O médico deixa de ver este paciente na fila. Se ele voltar, confirme a chegada de novo.', confirmar: 'Tirar da fila', perigo: true }))) return
    try { await mudar(a.id, para); avisarFila(); notificar(para === 'cancelar' ? 'Paciente tirado da fila' : 'Paciente de volta na fila') }
    catch (e: any) { notificar(e.message, 'erro') }
  }
  const naoVeio = async (e: Esperado) => {
    if (!(await confirmar({ titulo: `${e.paciente?.nome?.split(' ')[0] || 'Paciente'} não veio?`, mensagem: 'O agendamento fica marcado como falta e entra nos relatórios.', confirmar: 'Marcar falta', perigo: true }))) return
    try { await marcarFalta(e.id); mudou(); notificar('Falta registrada') } catch (er: any) { notificar(er.message, 'erro') }
  }

  // Enter na busca: um agendado só abre a chegada; ninguém abre o novo atendimento com o que foi digitado
  const enterNaBusca = () => {
    if (todosEsperados.length === 1) setPasso({ tipo: 'conferir', esperado: todosEsperados[0] })
    else if (busca.trim() && todosEsperados.length === 0 && totalNaClinica === 0) setPasso({ tipo: 'novo', busca: busca.trim() })
  }

  const demo = ehDemo()
  const pecas = fila?.pecas || SEM_PECAS
  const painel = pecas.tv ? config?.setores.find(s => s.ativo) : undefined
  const semSetores = config && !config.setores.some(s => s.ativo) && (pecas.tv || pecas.totem)

  if (erro?.faltaMigration) {
    return <div className="c360-pagina"><Card><EmptyState icon={Settings2} titulo="O módulo de atendimento ainda não está ativo" descricao="A recepção e a fila precisam ser liberadas na sua conta. Fale com o suporte do Clinical 360 para liberar." /></Card></div>
  }

  return (
    <div className="c360-pagina atd-pagina">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <AcoesDoCabecalho>
        {painel && <Button className="atd-so-largo" variant="secondary" icon={MonitorPlay} onClick={() => window.open(`/painel/${painel.painel_token}${demo ? '?demo=1' : ''}`, '_blank')}>Painel da TV</Button>}
        <Button icon={UserCheck} disabled={!fila} onClick={() => setPasso({ tipo: 'lista' })}>Paciente chegou</Button>
      </AcoesDoCabecalho>

      <div className="rec-barra">
        <SearchInput value={busca} onChange={setBusca} inputRef={buscaRef} placeholder={pecas.senha ? 'Nome, CPF, telefone ou senha' : 'Nome, CPF ou telefone'}
          onKeyDown={e => { if (e.key === 'Enter') enterNaBusca(); if (e.key === 'Escape') setBusca('') }}
          trailing={!busca ? <kbd>/</kbd> : undefined} style={{ flex: '1 1 260px', maxWidth: 420 }} />
        {(fila?.medicos.length || 0) > 1 && (
          <Select value={medicoFiltro} onChange={e => setMedicoFiltro(e.target.value)} style={{ width: 'auto', minWidth: 180 }} aria-label="Filtrar por médico">
            <option value="">Todos os médicos</option>
            {fila!.medicos.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </Select>
        )}
        <span className="rec-fim">
          {painel && <Button variant="ghost" icon={MonitorSpeaker} onClick={() => setRecado(true)}>Recado na TV</Button>}
          <Button variant="secondary" icon={UserPlus} onClick={() => setPasso({ tipo: 'novo', busca: busca.trim() })} disabled={!fila} title="Quem chegou sem horário marcado (tecla N)">Novo atendimento</Button>
        </span>
      </div>

      {semSetores && !demo && (
        <Card className="rec-aviso">
          <MonitorPlay size={18} color="var(--icone)" aria-hidden />
          <span>{pecas.tv ? 'A TV está ligada' : 'O totem está ligado'}{gestor ? ', mas falta cadastrar a sala de espera e os consultórios.' : ', mas falta a sala de espera. Peça a quem administra a clínica para cadastrar.'}</span>
          {gestor && <Button size="sm" variant="secondary" onClick={() => router.push('/minha-clinica?aba=atendimento')}>Configurar</Button>}
        </Card>
      )}

      {fila?.avisos?.filter(a => pecas.tv || a.tipo === 'atraso').map(a => (
        <Card key={a.id} className="rec-aviso">
          <MonitorSpeaker size={18} color="var(--icone)" aria-hidden />
          <span>{a.texto} {pecas.tv && <span className="atd-apoio">Na TV até {horaCurta(a.expira_em)}</span>}</span>
          <Button size="sm" variant="ghost" onClick={async () => { try { await retirarAviso(a.id); mudou() } catch (e: any) { notificar(e.message, 'erro') } }}>Retirar</Button>
        </Card>
      ))}

      {erro && !erro.faltaMigration && (
        <Card className="rec-aviso" role="alert">
          <span>A fila não atualizou. Confira a internet e tente de novo.</span>
          <Button size="sm" variant="secondary" onClick={recarregar}>Tentar de novo</Button>
        </Card>
      )}

      {fila && fila.medicos.length > 0 && <MedicosAgora fila={fila} config={config} agora={agora} />}
      {!!fila?.balcao?.length && <Balcao senhas={fila.balcao} tv={pecas.tv} agora={agora} onAtender={() => setPasso({ tipo: 'novo' })} onMudou={mudou} />}
      {!!fila?.saidas?.length && <SaindoDoConsultorio saidas={fila.saidas} onMudou={mudou} />}

      <div className="rec-duas">
        <Card padding={0}>
          <div style={cabecalho}>
            <h2 style={tituloCard}>Agendados de hoje</h2>
            <SegmentedControl size="sm" value={filtroAgenda} onChange={setFiltroAgenda}
              options={[{ value: 'chegar', label: `A chegar ${todosEsperados.length}` }, { value: 'atrasados', label: `Atrasados ${atrasados.length}` }]} />
          </div>
          {carregando && !fila ? <Linhas /> : esperados.length === 0 ? (
            busca.trim() ? (
              <EmptyState icon={UserPlus} titulo="Não está na agenda de hoje" descricao="Procure no cadastro, cadastre o paciente ou coloque na lista de espera."
                acao={<Button variant="secondary" icon={UserPlus} onClick={() => setPasso({ tipo: 'novo', busca: busca.trim() })}>Novo atendimento</Button>} />
            ) : <EmptyState icon={UserCheck} titulo={filtroAgenda === 'atrasados' ? 'Nenhum atrasado' : 'Todos já chegaram'} descricao="Quem tem horário hoje e ainda não chegou aparece aqui." />
          ) : esperados.map(e => {
            const atraso = minutosDesde(e.data_hora, agora)
            const anos = idade(e.paciente?.data_nascimento)
            return (
              <div key={e.id} style={linha}>
                <div className="rec-hora">{horaCurta(e.data_hora)}{atraso > 15 && <span>há {esperaTexto(atraso)}</span>}</div>
                <div className="rec-quem">
                  <div className="atd-nome"><NomePaciente id={e.paciente?.id} nome={e.paciente?.nome} />{anos !== null && <span className="atd-apoio" style={{ fontWeight: 400 }}> {anos} anos</span>}</div>
                  <div className="atd-apoio">{[e.medico?.nome, e.tipo === 'retorno' && !/^retorno/i.test(e.motivo || '') ? 'Retorno' : null, e.motivo, e.paciente?.convenio].filter(Boolean).join(', ')}</div>
                  <div className="rec-selos"><SeloPrioridade prioridade={prioridadePelaIdade(e.paciente?.data_nascimento)} />{e.status === 'confirmado' && <Badge tone="success" dot>Confirmou</Badge>}</div>
                </div>
                <div className="rec-botoes">
                  <IconButton icon={UserX} size={30} title={`Marcar falta de ${e.paciente?.nome || 'paciente'}`} onClick={() => naoVeio(e)} />
                  <button type="button" className="atd-acao" onClick={() => setPasso({ tipo: 'conferir', esperado: e })} aria-label={`${e.paciente?.nome || 'Paciente'} chegou`}>Chegou</button>
                </div>
              </div>
            )
          })}
        </Card>

        <Card padding={0}>
          <div style={cabecalho}><h2 style={tituloCard}>Na clínica <span className="atd-conta">{totalNaClinica}</span></h2></div>
          {carregando && !fila ? <Linhas /> : totalNaClinica === 0 ? (
            <EmptyState icon={Users} titulo="Sala de espera vazia" descricao="Depois da chegada, o paciente aparece aqui." />
          ) : (
            <>
              {naClinica.agora.length > 0 && <Secao>Chamados e em consulta</Secao>}
              {naClinica.agora.map(a => <LinhaNaClinica key={a.id} a={a} agora={agora} semTV={!pecas.tv} />)}
              {naClinica.triagem.length > 0 && <Secao>Na triagem</Secao>}
              {naClinica.triagem.map(a => <LinhaNaClinica key={a.id} a={a} agora={agora} />)}
              {naClinica.aguardando.length > 0 && <Secao>Aguardando o médico</Secao>}
              {naClinica.aguardando.map(a => (
                <LinhaNaClinica key={a.id} a={a} agora={agora} posicao={naClinica.aguardando.filter(x => x.medico_id === a.medico_id).indexOf(a) + 1}>
                  {a.senha && <IconButton icon={Printer} size={30} title={`Imprimir a senha ${a.senha} de novo`} onClick={() => imprimirSenha(a, nomeSetor(a.setor_id), pecas.tv)} />}
                  <IconButton icon={ArrowUpDown} size={30} title={`Mudar a prioridade de ${a.paciente?.nome || a.senha || 'paciente'}`} onClick={() => setMudarPrioridade(a)} />
                  <IconButton icon={XCircle} size={30} title={`Tirar ${a.paciente?.nome || a.senha || 'paciente'} da fila`} onClick={() => acao(a, 'cancelar')} />
                </LinhaNaClinica>
              ))}
              {naClinica.ausentes.length > 0 && <Secao>Não responderam à chamada</Secao>}
              {naClinica.ausentes.map(a => (
                <LinhaNaClinica key={a.id} a={a} agora={agora}>
                  <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => acao(a, 'voltar_fila')}>Voltar à fila</Button>
                </LinhaNaClinica>
              ))}
            </>
          )}
          {finalizados.length > 0 && (
            <details className="rec-atendidos">
              <summary>Atendidos hoje <span className="atd-conta">{finalizados.length}</span></summary>
              {finalizados.map(a => (
                <div key={a.id} style={linha}>
                  <SenhaChip senha={a.senha} />
                  <span className="rec-quem"><span className="atd-nome">{a.paciente?.nome}</span> <span className="atd-apoio">{a.medico?.nome}</span></span>
                  <span className="atd-apoio">{horaCurta(a.fim_em)}</span>
                </div>
              ))}
            </details>
          )}
        </Card>
      </div>

      <FluxoChegada passo={passo} setPasso={setPasso} fila={fila} config={config} medicoId={medicoFiltro || undefined} onPronto={() => { setBusca(''); recarregar() }} />
      {recado && <ModalRecado onClose={() => setRecado(false)} onPronto={() => { setRecado(false); mudou() }} />}
      {mudarPrioridade && <ModalPrioridade at={mudarPrioridade} onClose={() => setMudarPrioridade(null)} />}
    </div>
  )
}

const Secao = ({ children }: { children: React.ReactNode }) => <h3 className="atd-secao" style={{ margin: 0, fontWeight: 400 }}>{children}</h3>

function LinhaNaClinica({ a, agora, posicao, semTV, children }: { a: Atendimento; agora: number; posicao?: number; semTV?: boolean; children?: React.ReactNode }) {
  const detalhe = [
    a.medico?.nome,
    a.status === 'aguardando' ? `${posicao}º da fila, há ${esperaTexto(minutosDesde(a.chegada_em, agora)).replace('agora', 'menos de 1 min')}` : null,
    (a.status === 'chamado' || a.status === 'em_atendimento') && a.consultorio ? a.consultorio.nome : null,
    a.status === 'chamado' && a.chamadas > 1 ? `chamado ${a.chamadas} vezes` : null,
  ].filter(Boolean).join(', ')
  return (
    <div style={{ ...linha, borderTop: 'none' }}>
      <SenhaChip senha={a.senha} />
      <div className="rec-quem">
        <div className="atd-nome"><NomePaciente id={a.paciente_id} nome={a.paciente?.nome} /></div>
        <div className="atd-apoio">{detalhe}</div>
        <div className="rec-selos"><SeloRisco risco={a.risco} /><SeloPrioridade prioridade={a.prioridade} /></div>
      </div>
      {a.status !== 'aguardando' && a.status !== 'aguardando_triagem' && a.status !== 'ausente' && (semTV && a.status === 'chamado' ? <Badge tone="warning" dot>Chame agora</Badge> : <SeloStatus status={a.status} />)}
      {children && <div className="rec-botoes">{children}</div>}
    </div>
  )
}

function Linhas() {
  return <>{[0, 1, 2].map(i => <div key={i} style={linha}><span className="c360-skel" style={{ width: 46, height: 16, borderRadius: 6 }} /><span className="c360-skel" style={{ height: 12, width: '55%', borderRadius: 6 }} /></div>)}</>
}

function ModalPrioridade({ at, onClose }: { at: Atendimento; onClose: () => void }) {
  const [prioridade, setPrioridade] = useState<Prioridade>(at.prioridade)
  const salvar = async () => {
    try { await mudar(at.id, 'prioridade', { prioridade }); avisarFila(); onClose() } catch (e: any) { notificar(e.message, 'erro') }
  }
  return (
    <Modal titulo={`Prioridade de ${at.paciente?.nome?.split(' ')[0] || 'paciente'}`} onClose={onClose} largura={460}>
      <EscolhaPrioridade valor={prioridade} onChange={setPrioridade} />
      <p className="atd-apoio" style={{ margin: '12px 0 0' }}>{at.senha ? 'A senha continua a mesma. ' : ''}Só muda a ordem na fila.</p>
      <ModalAcoes>
        <Button variant="secondary" onClick={onClose}>Voltar</Button>
        <Button onClick={salvar}>Salvar</Button>
      </ModalAcoes>
    </Modal>
  )
}

/** Senhas de quem chegou sem horário. É a única fila que a recepção chama na TV. */
function Balcao({ senhas, tv, agora, onAtender, onMudou }: { senhas: SenhaBalcao[]; tv: boolean; agora: number; onAtender: () => void; onMudou: () => void }) {
  const [guiche, setGuiche] = useState('Recepção')
  const [chamando, setChamando] = useState(false)
  useEffect(() => { try { setGuiche(localStorage.getItem('c360-guiche') || 'Recepção') } catch {} }, [])
  const trocarGuiche = (v: string) => { setGuiche(v); try { localStorage.setItem('c360-guiche', v) } catch {} }
  // Mesma ordem de quem chama (prioridade da lei primeiro), para o botão dizer a senha certa
  const aguardando = ordenarFila(senhas.filter(s => s.status === 'aguardando').map(s => ({ ...s, horario_previsto: null, chegada_em: s.criado_em })))
  const chamadas = senhas.filter(s => s.status === 'chamado')

  const chamar = async (id?: string) => {
    setChamando(true)
    try {
      const r = await chamarBalcao({ id, guiche: guiche.trim() || 'Recepção' })
      if (r.fila_vazia || !r.senha) notificar('Nenhuma senha aguardando', 'info')
      else notificar(tv ? `Chamando ${r.senha.senha} na TV` : `Chame a senha ${r.senha.senha}`)
      onMudou()
    } catch (e: any) { notificar(e.message, 'erro') } finally { setChamando(false) }
  }
  const concluir = async (s: SenhaBalcao, status: 'atendido' | 'desistiu') => {
    try { await concluirBalcao(s.id, status); onMudou() } catch (e: any) { notificar(e.message, 'erro') }
  }

  return (
    <Card padding={0}>
      <div style={cabecalho}>
        <h2 style={tituloCard}>Senhas no balcão <span className="atd-conta">{aguardando.length}</span></h2>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {tv && <Input value={guiche} onChange={e => trocarGuiche(e.target.value)} aria-label="Nome do guichê" title="Nome que a TV anuncia. Exemplo: Guichê 2" style={{ width: 130, height: 32 }} />}
          <Button size="sm" variant="secondary" icon={Megaphone} onClick={() => chamar()} disabled={chamando || !aguardando.length}>{aguardando.length ? `Chamar ${aguardando[0].senha}` : 'Ninguém na fila'}</Button>
        </div>
      </div>
      {chamadas.map(s => (
        <div key={s.id} style={{ ...linha, background: 'var(--azul-suave)' }}>
          <SenhaChip senha={s.senha} destaque />
          <span className="rec-quem">Chamada{s.guiche ? ` em ${s.guiche}` : ''} <span className="atd-apoio">{s.motivo === 'sem_cpf' ? 'Não sabia o CPF' : 'Sem horário'}</span></span>
          <div className="rec-botoes">
            <IconButton icon={RotateCcw} size={30} title={`Chamar a senha ${s.senha} de novo`} onClick={() => chamar(s.id)} />
            <IconButton icon={XCircle} size={30} title={`Senha ${s.senha} não apareceu`} onClick={() => concluir(s, 'desistiu')} />
            <Button size="sm" variant="secondary" icon={UserPlus} onClick={() => { concluir(s, 'atendido'); onAtender() }}>Atender</Button>
          </div>
        </div>
      ))}
      {aguardando.map(s => (
        <div key={s.id} style={linha}>
          <SenhaChip senha={s.senha} />
          <span className="rec-quem atd-apoio">{s.origem === 'totem' ? 'Senha do totem' : 'Senha do balcão'}, há {esperaTexto(minutosDesde(s.criado_em, agora)).replace('agora', 'menos de 1 min')} <SeloPrioridade prioridade={s.prioridade} /></span>
          <button type="button" className="atd-acao" onClick={() => chamar(s.id)} disabled={chamando} aria-label={`Chamar a senha ${s.senha}`}>Chamar</button>
        </div>
      ))}
    </Card>
  )
}

/** Recado na TV da sala de espera. Some sozinho no prazo escolhido. */
function ModalRecado({ onClose, onPronto }: { onClose: () => void; onPronto: () => void }) {
  const [texto, setTexto] = useState('')
  const [horas, setHoras] = useState(2)
  const prontos = ['Sistema de cartão fora do ar. Aceitamos Pix e dinheiro', 'Atendimento por ordem de chegada e prioridade, conforme a lei', 'Wi-Fi para pacientes: peça a senha na recepção']
  const salvar = async () => {
    try { await publicarRecado(texto.trim(), horas); notificar('Recado publicado na TV'); onPronto() } catch (e: any) { notificar(e.message, 'erro') }
  }
  return (
    <Modal titulo="Recado na TV" onClose={onClose} largura={500}>
      <Field label="Recado"><Input aria-label="Recado" value={texto} onChange={e => setTexto(e.target.value)} maxLength={160} placeholder="Ex.: Hoje a entrada é pela porta lateral" autoFocus /></Field>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
        {prontos.map(p => <Chip key={p} ativo={texto === p} onClick={() => setTexto(p)}>{p}</Chip>)}
      </div>
      <Field label="Fica na TV por" style={{ marginTop: 16 }}>
        <SegmentedControl value={String(horas)} onChange={v => setHoras(Number(v))} options={[{ value: '0.5', label: '30 min' }, { value: '1', label: '1 h' }, { value: '2', label: '2 h' }, { value: '4', label: '4 h' }, { value: '12', label: 'O dia todo' }]} />
      </Field>
      <ModalAcoes>
        <Button variant="secondary" onClick={onClose}>Voltar</Button>
        <Button icon={MonitorSpeaker} onClick={salvar} disabled={texto.trim().length < 3}>Publicar</Button>
      </ModalAcoes>
    </Modal>
  )
}

const CSS = `
.rec-barra { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.rec-barra kbd { padding: 0 6px; border: 1px solid var(--linha); border-radius: 6px; font: inherit; font-size: 12px; color: var(--texto-3); }
.rec-fim { display: flex; gap: 8px; margin-left: auto; }
.rec-aviso { display: flex; align-items: center; gap: 12px; padding: 12px 20px !important; font-size: 13.5px; } .rec-aviso > span { flex: 1; min-width: 0; } .rec-aviso .atd-apoio { margin-left: 6px; }
.rec-duas { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 16px; align-items: start; }
.rec-hora { width: 58px; flex: none; font-size: 13.5px; font-variant-numeric: tabular-nums; } .rec-hora span { display: block; font-size: 12px; color: var(--atencao); }
.rec-quem { flex: 1; min-width: 0; font-size: 13.5px; }
.rec-selos { display: flex; flex-wrap: wrap; gap: 0 14px; } .rec-selos:not(:empty) { margin-top: 3px; }
.rec-botoes { display: flex; align-items: center; gap: 4px; flex: none; }
.rec-atendidos { border-top: 1px solid var(--linha); } .rec-atendidos summary { padding: 13px 20px; font-size: 13.5px; font-weight: 500; cursor: pointer; }
@media (max-width: 1100px) { .rec-duas { grid-template-columns: minmax(0,1fr); } }
@media (max-width: 860px) { .rec-botoes button { min-width: 40px; min-height: 40px; } }
@media (max-width: 759px) { .rec-fim { width: 100%; margin: 0; } .rec-fim > * { flex: 1; } .rec-hora { width: 46px; } }
`
