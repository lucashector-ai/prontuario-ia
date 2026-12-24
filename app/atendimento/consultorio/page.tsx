'use client'
/**
 * Consultório — a estação do médico durante o turno, tudo numa tela:
 *   fila do dia (chamar próximo / um específico / de novo) · paciente atual com a
 *   ficha (alergias, remédios, pré-consulta do WhatsApp, últimas consultas) ·
 *   gravação da consulta com prontuário pela IA · finalizar com retorno.
 * ?demo=1 roda com dados de exemplo, sem gravar nada.
 */
import { COLUNAS_MEDICO } from '@/lib/medico-colunas'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AlarmClock, BellRing, CirclePlus, DoorOpen, Megaphone, MonitorPlay, Play, Settings2, UserX } from '@/components/icones'
import { tokens as T } from '@/lib/design-tokens'
import { usePageHeader } from '@/components/shell/header-context'
import { Badge, Button, Card, Chip, EmptyState, Field, Input, Modal, ModalAcoes, Select, Switch, Textarea } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { useFila } from '@/lib/atendimento/useFila'
import { abrirFicha, avisarAtraso, avisarFila, carregarConfig, encerrarAtraso, carregarFicha, carregarTriagem, chamar, definirConsultorio, ehDemo, mudar, type Config, type Ficha, type Triagem } from '@/lib/atendimento/cliente'
import { SEM_PECAS, formatarTelefone, hojeSP, imc, minutosDesde, ordenarFila, type Atendimento } from '@/lib/atendimento/comum'
import { SeloPrioridade, SeloRisco, SeloStatus, SenhaChip, esperaTexto, horaCurta, idade } from '@/components/atendimento/partes'
import { GravadorConsulta, type SituacaoDaConsulta } from '@/components/atendimento/GravadorConsulta'
import { FichaDaConsulta } from '@/components/consulta/FichaDaConsulta'
import { montarPessoa } from '@/components/consulta/pessoa'
import { ehApoio } from '@/lib/cargos'
import { perfilAtual } from '@/lib/atendimento/posto'
import { comDemo, MEDICO_DEMO } from '@/lib/demo'
import { supabase } from '@/lib/supabase'

const SEM_CONSULTA: SituacaoDaConsulta = { salva: false, assinada: false, ouvindo: false }
const PRAZOS_RETORNO = [7, 15, 30, 60, 90, 180]

export default function ConsultorioPage() {
  const router = useRouter()
  usePageHeader('Consultório', 'Sua fila de hoje: chame, atenda e registre')

  const [medicoLogado, setMedicoLogado] = useState<string | null>(null)
  const [medicoId, setMedicoId] = useState<string>('')
  const [consultorioId, setConsultorioId] = useState<string>('')
  const [config, setConfig] = useState<Config | null>(null)
  const [chamando, setChamando] = useState(false)
  const [finalizando, setFinalizando] = useState<Atendimento | null>(null)
  const [consulta, setConsulta] = useState<SituacaoDaConsulta>(SEM_CONSULTA)
  // Chamada automática: ao finalizar, já chama o próximo. Desligada por padrão — o médico decide quando chamar.
  const [autoChamar, setAutoChamar] = useState(false)
  useEffect(() => { try { setAutoChamar(localStorage.getItem('c360-chamada-automatica') === '1') } catch {} }, [])
  const trocarAuto = (v: boolean) => { setAutoChamar(v); try { localStorage.setItem('c360-chamada-automatica', v ? '1' : '0') } catch {} }
  const [agora, setAgora] = useState(() => Date.now())
  const demo = ehDemo()
  const [gestor, setGestor] = useState(false)
  useEffect(() => { setGestor(perfilAtual() === 'gestor') }, [])

  useEffect(() => {
    try {
      const m = localStorage.getItem('medico')
      if (m && !localStorage.getItem('clinica_admin')) {
        const med = JSON.parse(m)
        if (!ehApoio(med.cargo)) { setMedicoLogado(med.id); setMedicoId(demo ? 'demo-medico' : med.id) }
      } else {
        const salvo = localStorage.getItem('c360-consultorio-medico')
        if (salvo) setMedicoId(salvo)
      }
    } catch {}
    carregarConfig().then(setConfig).catch(() => setConfig({ setores: [], consultorios: [], pecas: SEM_PECAS }))
    const t = setInterval(() => setAgora(Date.now()), 30000)
    return () => clearInterval(t)
  }, [demo])

  const { fila, carregando, erro, recarregar } = useFila(medicoId || null, !!medicoId || !medicoLogado)

  useEffect(() => { if (!medicoId && fila?.medicos.length) setMedicoId(fila.medicos[0].id) }, [fila, medicoId])

  // Consultório do dia: escolhido ao entrar (vale para hoje, neste computador, para este médico)
  const [escolhendoSala, setEscolhendoSala] = useState(false)
  const [atrasoAberto, setAtrasoAberto] = useState(false)
  useEffect(() => {
    if (!config || !medicoId) return
    const ativos = config.consultorios.filter(c => c.ativo)
    if (!ativos.length) return
    let salvo: { dia?: string; id?: string } = {}
    try { salvo = JSON.parse(localStorage.getItem('c360-sala-' + medicoId) || '{}') } catch {}
    if (salvo.dia === hojeSP() && ativos.some(c => c.id === salvo.id)) setConsultorioId(salvo.id!)
    else if (ativos.length === 1) escolherSala(ativos[0].id)
    else { setConsultorioId(''); setEscolhendoSala(true) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, medicoId])

  const escolherMedico = (id: string) => { setMedicoId(id); try { localStorage.setItem('c360-consultorio-medico', id) } catch {} }
  const escolherSala = (id: string) => {
    setConsultorioId(id); setEscolhendoSala(false)
    try { localStorage.setItem('c360-sala-' + medicoId, JSON.stringify({ dia: hojeSP(), id })) } catch {}
    if (medicoId) definirConsultorio(medicoId, id).catch(() => {})
  }

  // Cadastro do médico (nome, CRM e clínica vão nos documentos)
  const [medico, setMedico] = useState<any>(null)
  useEffect(() => {
    if (!medicoId) return
    if (demo) { setMedico({ ...MEDICO_DEMO, id: medicoId }); return }
    let vivo = true
    setMedico({ id: medicoId })
    supabase.from('medicos').select(COLUNAS_MEDICO).eq('id', medicoId).maybeSingle().then(({ data }) => { if (vivo && data) setMedico(data) })
    return () => { vivo = false }
  }, [medicoId, demo])

  const meus = useMemo(() => (fila?.atendimentos || []).filter(a => a.medico_id === medicoId), [fila, medicoId])
  const atual = useMemo(() => meus.filter(a => a.status === 'em_atendimento' || a.status === 'chamado')
    .sort((a, b) => (b.chamado_em || '').localeCompare(a.chamado_em || ''))[0] || null, [meus])
  const espera = useMemo(() => ordenarFila(meus.filter(a => a.status === 'aguardando')), [meus])
  const ausentes = meus.filter(a => a.status === 'ausente')
  const naTriagem = meus.filter(a => a.status === 'aguardando_triagem' || a.status === 'em_triagem').length
  const atendidos = meus.filter(a => a.status === 'finalizado').sort((a, b) => (b.fim_em || '').localeCompare(a.fim_em || ''))
  const naoChegaram = (fila?.esperados || []).filter(e => e.medico_id === medicoId)
  const sala = config?.consultorios.find(c => c.id === consultorioId)
  const setor = config?.setores.find(s => s.id === sala?.setor_id)

  const pecas = fila?.pecas || SEM_PECAS
  const chamarProximo = async (atendimentoId?: string, rechamar = false) => {
    if (!medicoId) return
    setChamando(true)
    try {
      const r = await chamar({ medico_id: medicoId, consultorio_id: consultorioId || null, atendimento_id: atendimentoId, rechamar })
      if (r.fila_vazia) notificar('Ninguém aguardando na sua fila agora', 'info')
      else {
        const quem = [r.atendimento!.senha, r.atendimento!.paciente?.nome?.split(' ')[0]].filter(Boolean).join(', ') || 'o paciente'
        notificar(!pecas.tv ? `A recepção foi avisada para chamar ${quem}` : rechamar ? `Chamando ${quem} de novo` : `Chamando ${quem}`)
      }
      avisarFila(); recarregar()
    } catch (e: any) { notificar(e.message, 'erro') }
    finally { setChamando(false) }
  }

  // Resposta imediata na tela; a fila confirma em seguida (antes levava ~8s sem sinal nenhum)
  const [mudando, setMudando] = useState<'iniciar' | 'ausente' | null>(null)
  const mudarAtual = async (para: 'iniciar' | 'ausente') => {
    if (!atual || mudando) return
    setMudando(para)
    try { await mudar(atual.id, para); avisarFila(); await recarregar() } catch (e: any) { notificar(e.message, 'erro') } finally { setMudando(null) }
  }

  const pedirFinalizar = async () => {
    if (!atual) return
    if (consulta.ouvindo) { notificar('A consulta ainda está sendo gravada. Encerre a gravação antes de finalizar.', 'info'); return }
    if (!consulta.salva && !(await confirmar({ titulo: 'Finalizar sem prontuário?', mensagem: 'Esta consulta ainda não foi gravada nem salva no histórico do paciente.', confirmar: 'Finalizar mesmo assim', cancelar: 'Voltar' }))) return
    if (consulta.salva && !consulta.assinada && !(await confirmar({ titulo: 'Finalizar sem assinar?', mensagem: 'O prontuário está salvo como rascunho. Depois você revisa e assina em Prontuários para assinar.', confirmar: 'Finalizar e assinar depois', cancelar: 'Voltar' }))) return
    setFinalizando(atual)
  }
  const aoMudarConsulta = useCallback((c: SituacaoDaConsulta) => setConsulta(c), [])

  if (erro?.faltaMigration) {
    return <div className="c360-pagina"><Card><EmptyState icon={Settings2} titulo="O módulo de atendimento ainda não está ativo" descricao="A recepção e a fila precisam ser liberadas na sua conta. Fale com o suporte do Clinical 360 para liberar." /></Card></div>
  }

  const semSalas = pecas.tv && gestor && config && config.consultorios.filter(c => c.ativo).length === 0
  const podeChamar = !chamando && espera.length > 0 && !atual

  const atraso = fila?.avisos?.find(a => a.tipo === 'atraso' && a.medico_id === medicoId)
  const proximo = espera[0]
  const listaDeEspera = (
    <Card padding={0}>
      <h2 className="ct-cab">Na espera <span>{espera.length}</span>{naTriagem > 0 && <em>{naTriagem} na triagem</em>}</h2>
      {carregando && !fila ? <div style={{ padding: '4px 20px 20px' }}><span className="c360-skel" style={{ display: 'block', height: 44, borderRadius: 10 }} /></div>
        : espera.length === 0 ? <p className="ct-vazio">Ninguém na sala de espera.</p>
        : <ol className="ct-lista">{espera.map(a => (
          <li key={a.id}>
            <SenhaChip senha={a.senha} />
            <div className="ct-quem"><b>{a.paciente?.nome || 'Paciente'}</b>
              <span>{a.horario_previsto ? `Marcado para ${horaCurta(a.horario_previsto)}` : 'Encaixe'}, espera {minutosDesde(a.chegada_em, agora) < 1 ? 'há menos de 1 min' : `há ${esperaTexto(minutosDesde(a.chegada_em, agora))}`}</span>
              {(a.risco || a.prioridade !== 'normal') && <div className="ct-selos"><SeloRisco risco={a.risco} /><SeloPrioridade prioridade={a.prioridade} /></div>}
            </div>
            {!atual && <Button size="sm" variant="secondary" onClick={() => chamarProximo(a.id)} disabled={chamando} aria-label={`Chamar ${a.paciente?.nome || a.senha}`}>Chamar</Button>}
          </li>
        ))}</ol>}
      {ausentes.length > 0 && <>
        <h3 className="ct-sub">Não responderam à chamada</h3>
        <ul className="ct-lista">{ausentes.map(a => (
          <li key={a.id}><SenhaChip senha={a.senha} /><div className="ct-quem"><b>{a.paciente?.nome || 'Paciente'}</b></div>
            {!atual && <Button size="sm" variant="ghost" icon={BellRing} onClick={() => chamarProximo(a.id)} disabled={chamando}>Chamar de novo</Button>}</li>
        ))}</ul>
      </>}
    </Card>
  )
  const resto = (
    <Card padding={0}>
      <details className="ct-det">
        <summary>Ainda não chegaram <span>{naoChegaram.length}</span></summary>
        {naoChegaram.length === 0 ? <p className="ct-vazio">Todos os agendados já chegaram.</p> : <ul className="ct-lista">{naoChegaram.map(e => (
          <li key={e.id}><span className="ct-hora">{horaCurta(e.data_hora)}</span><div className="ct-quem"><b>{e.paciente?.nome}</b></div>{minutosDesde(e.data_hora, agora) > 15 && <Badge tone="danger" dot>Atrasado</Badge>}</li>
        ))}</ul>}
      </details>
      <details className="ct-det">
        <summary>Atendidos hoje <span>{atendidos.length}</span></summary>
        {atendidos.length === 0 ? <p className="ct-vazio">Nenhum ainda.</p> : <ul className="ct-lista">{atendidos.map(a => (
          <li key={a.id}><span className="ct-hora">{horaCurta(a.inicio_em)}</span><div className="ct-quem"><b>{a.paciente?.nome}</b></div><span className="ct-apoio">até {horaCurta(a.fim_em)}</span></li>
        ))}</ul>}
      </details>
    </Card>
  )

  return (
    <div className="c360-pagina ct">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {/* Quem, onde e os recados do turno */}
      <div className="ct-barra">
        {!medicoLogado && (fila?.medicos.length || 0) > 0 && (
          <Select value={medicoId} onChange={e => escolherMedico(e.target.value)} style={{ width: 'auto', minWidth: 200 }} aria-label="Médico">
            {fila!.medicos.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </Select>
        )}
        {config && config.consultorios.length > 0 && <Button variant="secondary" icon={DoorOpen} onClick={() => setEscolhendoSala(true)} title="Trocar de consultório">{sala?.nome || 'Escolher consultório'}</Button>}
        <span style={{ flex: 1 }} />
        {pecas.tv && setor && <Button variant="ghost" icon={MonitorPlay} onClick={() => window.open(comDemo(`/painel/${setor.painel_token}`), '_blank')}>Painel da TV</Button>}
        <Button variant="ghost" icon={CirclePlus} onClick={() => router.push(comDemo('/nova-consulta'))} title="Para quem não passou pela recepção (encaixe, retorno rápido, telefone)">Consulta fora da fila</Button>
        {atraso ? <span className="ct-atraso"><Badge tone="warning" dot>Atraso avisado</Badge><Button size="sm" variant="ghost" onClick={async () => { try { await encerrarAtraso(medicoId); avisarFila(); recarregar(); notificar(pecas.tv ? 'Recado de atraso retirado da TV' : 'Aviso de atraso retirado') } catch (e: any) { notificar(e.message, 'erro') } }}>Retirar</Button></span>
          : <Button variant="ghost" icon={AlarmClock} onClick={() => setAtrasoAberto(true)} disabled={!medicoId}>Avisar atraso</Button>}
        <Switch checked={autoChamar} onChange={trocarAuto} label="Chamar o próximo ao finalizar" />
      </div>

      {semSalas && !demo && (
        <div className="ct-aviso">
          <DoorOpen size={18} aria-hidden /><span>Cadastre os consultórios para a TV mostrar para onde o paciente deve ir.</span>
          <Button size="sm" variant="secondary" onClick={() => router.push('/minha-clinica?aba=atendimento')}>Configurar</Button>
        </div>
      )}

      {atual ? (
        <PacienteAtual key={atual.id} at={atual} medico={medico} agora={agora} chamando={chamando} mudando={mudando} assinada={consulta.assinada}
          onEntrou={() => mudarAtual('iniciar')} onAusente={() => mudarAtual('ausente')} onRechamar={() => chamarProximo(atual.id, true)}
          onFinalizar={pedirFinalizar} onSituacao={aoMudarConsulta}>{listaDeEspera}{resto}</PacienteAtual>
      ) : (
        <div className="ct-grade">
          <div className="ct-col">
            {carregando && !fila ? <div className="c360-skel" style={{ height: 150, borderRadius: 16 }} aria-busy="true" /> : (
              <Card padding={24}>
                <div className="ct-livre">
                  <div><p className="ct-apoio" style={{ margin: 0 }}>{proximo ? 'Próximo da fila' : 'Consultório livre'}</p>
                    <h2>{proximo ? proximo.paciente?.nome || proximo.senha : 'Ninguém aguardando agora'}</h2>
                    <p className="ct-apoio">{proximo ? [proximo.senha ? `Senha ${proximo.senha}` : null, proximo.horario_previsto ? `Marcado para ${horaCurta(proximo.horario_previsto)}` : 'Encaixe', proximo.prioridade !== 'normal' ? 'prioritário' : null].filter(Boolean).join(', ') : 'Quando a recepção confirmar a chegada, o paciente aparece aqui.'}</p></div>
                  {proximo && <Button size="lg" icon={Megaphone} onClick={() => chamarProximo()} disabled={!podeChamar}>{chamando ? 'Chamando…' : 'Chamar próximo'}</Button>}
                </div>
              </Card>
            )}
            {listaDeEspera}
          </div>
          <div className="ct-col">{resto}</div>
        </div>
      )}

      {erro && !erro.faltaMigration && (
        <div style={{ fontSize: 13, color: T.status.danger, display: 'flex', alignItems: 'center', gap: 10 }}>
          {erro.msg} <Button size="sm" variant="secondary" onClick={recarregar}>Tentar de novo</Button>
        </div>
      )}

      {atrasoAberto && (
        <ModalAtraso tv={pecas.tv} onClose={() => setAtrasoAberto(false)} onAvisar={async (min) => {
          try {
            await avisarAtraso(medicoId, min)
            notificar(pecas.tv ? 'Atraso avisado na TV e à recepção' : 'Atraso avisado à recepção')
            setAtrasoAberto(false); avisarFila(); recarregar()
          } catch (e: any) { notificar(e.message, 'erro') }
        }} />
      )}

      {escolhendoSala && config && (
        <ModalSala tv={pecas.tv} config={config} atual={consultorioId} outros={(fila?.medicos || []).filter(m => m.id !== medicoId)}
          onEscolher={escolherSala} onClose={consultorioId ? () => setEscolhendoSala(false) : undefined} />
      )}

      {finalizando && (
        <ModalFinalizar at={finalizando} chamarDepois={autoChamar && espera.length > 0} onClose={() => setFinalizando(null)}
          onPronto={async (chamarSeguinte) => {
            try { sessionStorage.removeItem('c360-consulta-' + finalizando.id) } catch {}
            setFinalizando(null); setConsulta(SEM_CONSULTA); avisarFila(); await recarregar()
            if (chamarSeguinte) chamarProximo()
          }} />
      )}
    </div>
  )
}

function PacienteAtual({ at, medico, agora, chamando, mudando, assinada, onEntrou, onAusente, onRechamar, onFinalizar, onSituacao, children }: {
  at: Atendimento; medico: any; agora: number; chamando: boolean; mudando: 'iniciar' | 'ausente' | null; assinada: boolean
  onEntrou: () => void; onAusente: () => void; onRechamar: () => void; onFinalizar: () => void; onSituacao: (s: SituacaoDaConsulta) => void; children: React.ReactNode
}) {
  const [ficha, setFicha] = useState<Ficha | null>(null)
  const [falhou, setFalhou] = useState(false)
  const [triagem, setTriagem] = useState<Triagem | null>(null)
  const [entrou, setEntrou] = useState(false)      // acabou de iniciar: abre a tela azul
  useEffect(() => {
    if (!at.paciente_id) { setFalhou(true); return }
    setFalhou(false)
    carregarFicha(at.paciente_id, at.agendamento_id).then(setFicha).catch(() => { setFicha(null); setFalhou(true) })
  }, [at.paciente_id, at.agendamento_id])
  useEffect(() => { if (at.risco) carregarTriagem(at.id).then(setTriagem).catch(() => {}) }, [at.id, at.risco])

  const pessoa = useMemo(() => ficha ? montarPessoa({ ...at.paciente, ...ficha.paciente }, ficha.agendamento?.motivo || triagem?.queixa)
    : { ...montarPessoa(at.paciente || { id: at.paciente_id }, triagem?.queixa), ficha: falhou ? 'falhou' as const : 'carregando' as const }, [ficha, falhou, at.paciente, at.paciente_id, triagem])
  const paciente = at.paciente_id ? { ...at.paciente, ...ficha?.paciente, id: at.paciente_id, telefone: ficha?.paciente.telefone || at.paciente?.telefone } : null
  const anos = idade(at.paciente?.data_nascimento)
  const emAtendimento = at.status === 'em_atendimento'
  const ha = (iso: string | null) => { const m = minutosDesde(iso!, agora); return m < 1 ? 'agora' : `há ${esperaTexto(m)}` }

  return (
    <div className="ct-grade">
      <div className="ct-col">
        <Card padding="18px 24px">
          <div className="ct-atual">
            <SenhaChip senha={at.senha} destaque />
            <div className="ct-quem">
              <button type="button" onClick={() => abrirFicha(at.paciente_id)} title="Ver ficha e histórico">{at.paciente?.nome || 'Paciente'}</button>
              <span>{[anos !== null ? `${anos} anos` : null, pessoa.convenio, at.horario_previsto ? `marcado para ${horaCurta(at.horario_previsto)}` : 'encaixe',
                emAtendimento ? `em consulta ${ha(at.inicio_em)}` : `chamado ${ha(at.chamado_em)}${at.chamadas > 1 ? `, ${at.chamadas} vezes` : ''}`].filter(Boolean).join(', ')}</span>
              <div className="ct-selos"><SeloStatus status={at.status} /><SeloRisco risco={at.risco} completo /><SeloPrioridade prioridade={at.prioridade} /></div>
            </div>
            <div className="ct-acoes">
              {emAtendimento ? <Button variant={assinada ? 'primary' : 'secondary'} onClick={onFinalizar}>Finalizar atendimento</Button> : <>
                <Button variant="ghost" icon={UserX} onClick={onAusente} disabled={!!mudando}>Não apareceu</Button>
                <Button variant="secondary" icon={BellRing} onClick={onRechamar} disabled={chamando}>Chamar de novo</Button>
                <Button icon={Play} onClick={() => { setEntrou(true); onEntrou() }} disabled={!!mudando}>{mudando === 'iniciar' ? 'Iniciando…' : 'Iniciar consulta'}</Button>
              </>}
            </div>
          </div>
        </Card>
        {emAtendimento && medico && <GravadorConsulta chave={at.id} medico={medico} paciente={paciente} pessoa={pessoa} abrirLogo={entrou && (!!ficha || falhou)} onSituacao={onSituacao} onFinalizar={onFinalizar} />}
        {!emAtendimento && <Card padding={24}><p className="ct-apoio" style={{ margin: 0 }}>Quando {pessoa.primeiro} entrar, toque em Iniciar consulta. Antes de gravar, você confere o motivo e as alergias.</p></Card>}
      </div>
      <div className="ct-col">
        {triagem && <CartaoTriagem t={triagem} />}
        <FichaDaConsulta pessoa={pessoa} anteriores={ficha?.consultas || []} preConsulta={ficha?.agendamento?.pre_consulta_contexto}>
          {paciente?.telefone && <section><h3>Celular</h3><div>{formatarTelefone(paciente.telefone)}</div></section>}
        </FichaDaConsulta>
        {children}
      </div>
    </div>
  )
}

const PARA_RECEPCAO: { v: string; label: string }[] = [
  { v: 'exames', label: 'Pedido de exames' }, { v: 'receita', label: 'Receita' }, { v: 'atestado', label: 'Atestado ou declaração' },
  { v: 'procedimento', label: 'Agendar procedimento' }, { v: 'encaminhamento', label: 'Encaminhamento' },
]

function ModalFinalizar({ at, chamarDepois, onClose, onPronto }: { at: Atendimento; chamarDepois: boolean; onClose: () => void; onPronto: (chamarProximo: boolean) => void }) {
  const [dias, setDias] = useState<number | null>(null)
  const [outro, setOutro] = useState('')
  const [motivo, setMotivo] = useState('')
  const [itens, setItens] = useState<string[]>([])
  const [recado, setRecado] = useState('')
  const [salvando, setSalvando] = useState(false)
  const prazo = dias ?? (Number(outro) > 0 ? Number(outro) : null)
  const vaiParaRecepcao = !!prazo || itens.length > 0 || !!recado.trim()
  const alternar = (v: string) => setItens(l => l.includes(v) ? l.filter(x => x !== v) : [...l, v])

  const finalizar = async () => {
    setSalvando(true)
    try {
      await mudar(at.id, 'finalizar', {
        retorno: prazo ? { dias: prazo, motivo: motivo.trim() || undefined } : null,
        saida: itens.length || recado.trim() ? { itens, obs: recado.trim() || undefined } : null,
      })
      notificar(vaiParaRecepcao ? 'Atendimento finalizado. A recepção já foi avisada.' : 'Atendimento finalizado')
      onPronto(chamarDepois)
    } catch (e: any) { notificar(e.message, 'erro'); setSalvando(false) }
  }

  return (
    <Modal titulo={`Finalizar o atendimento de ${at.paciente?.nome?.split(' ')[0] || at.senha}`} onClose={onClose} largura={540}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Field label="Retorno" hint="A recepção recebe o aviso na hora e agenda com o paciente na saída.">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <Chip ativo={dias === null && !outro} onClick={() => { setDias(null); setOutro('') }}>Sem retorno</Chip>
            {PRAZOS_RETORNO.map(d => <Chip key={d} ativo={dias === d} onClick={() => { setDias(d); setOutro('') }}>{d < 60 ? `${d} dias` : `${d / 30} meses`}</Chip>)}
            <Input value={outro} onChange={e => { setOutro(e.target.value.replace(/\D/g, '').slice(0, 3)); setDias(null) }} placeholder="Outro (dias)" inputMode="numeric" style={{ width: 120, height: 32 }} />
          </div>
        </Field>
        {prazo && (
          <Field label="Motivo do retorno (opcional)">
            <Input value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Ex.: trazer exames de sangue" />
          </Field>
        )}
        <Field label="Para a recepção">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {PARA_RECEPCAO.map(o => <Chip key={o.v} ativo={itens.includes(o.v)} onClick={() => alternar(o.v)}>{o.label}</Chip>)}
          </div>
        </Field>
        <Field label="Recado para a recepção (opcional)">
          <Textarea value={recado} onChange={e => setRecado(e.target.value)} rows={2} placeholder="Ex.: agendar fisioterapia duas vezes por semana, cobrar só a consulta" maxLength={500} />
        </Field>
        {vaiParaRecepcao && (
          <div style={{ fontSize: 13, color: T.text.secondary, background: 'var(--apagado)', padding: '10px 12px', borderRadius: 10 }}>
            A recepção recebe um aviso agora e o paciente aparece em “Saindo do consultório”.
          </div>
        )}
      </div>
      <ModalAcoes>
        <Button variant="secondary" onClick={onClose}>Voltar</Button>
        <Button icon={chamarDepois ? Megaphone : undefined} onClick={finalizar} disabled={salvando}>{salvando ? 'Finalizando…' : chamarDepois ? 'Finalizar e chamar próximo' : 'Finalizar'}</Button>
      </ModalAcoes>
    </Modal>
  )
}

/** "Em qual consultório você está hoje?" Aparece ao entrar e mostra salas usadas por outros médicos. */
function ModalSala({ tv, config, atual, outros, onEscolher, onClose }: {
  tv: boolean; config: Config; atual: string; outros: { id: string; nome: string; consultorio_id: string | null }[]
  onEscolher: (id: string) => void; onClose?: () => void
}) {
  const setores = config.setores.filter(s => config.consultorios.some(c => c.setor_id === s.id && c.ativo))
  return (
    <Modal titulo="Em qual consultório você está hoje?" onClose={onClose || (() => {})} largura={520}>
      <div style={{ fontSize: 13, color: T.text.secondary, marginBottom: 14 }}>{tv ? 'A TV chama os pacientes para esta sala e a recepção vê onde você está.' : 'A recepção vê onde você está e manda os pacientes para esta sala.'}</div>
      {setores.map(s => (
        <div key={s.id} style={{ marginBottom: 14 }}>
          {setores.length > 1 && <div style={{ fontSize: 12, fontWeight: 600, color: T.text.tertiary, marginBottom: 8 }}>{s.nome}</div>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8 }}>
            {config.consultorios.filter(c => c.setor_id === s.id && c.ativo).map(c => {
              const ocupado = outros.find(m => m.consultorio_id === c.id)
              const ativo = atual === c.id
              return (
                <button key={c.id} type="button" aria-pressed={ativo} onClick={() => onEscolher(c.id)} style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4, padding: '14px 14px', borderRadius: 12, cursor: 'pointer', textAlign: 'left',
                  fontFamily: 'inherit', background: ativo ? T.brand.primarySubtle : '#fff', border: `1px solid ${ativo ? T.brand.primaryAccent : T.border.default}`,
                }}>
                  <span style={{ fontSize: 14.5, fontWeight: 600, color: T.text.primary }}>{c.nome}</span>
                  <Badge tone={ocupado ? 'warning' : 'success'} dot>{ocupado ? `Com ${ocupado.nome.split(' ').slice(0, 2).join(' ')}` : 'Livre'}</Badge>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </Modal>
  )
}

/** O que a enfermagem registrou na triagem, para o médico ver de relance. */
function CartaoTriagem({ t }: { t: Triagem }) {
  const itens: [string, string | null][] = [
    ['PA', t.pa_sistolica ? `${t.pa_sistolica}x${t.pa_diastolica ?? '?'}` : null], ['FC', t.fc ? `${t.fc} bpm` : null], ['FR', t.fr ? `${t.fr} irpm` : null],
    ['Temp', t.temperatura ? `${t.temperatura}°C` : null], ['SpO₂', t.spo2 ? `${t.spo2}%` : null], ['Glicemia', t.glicemia ? `${t.glicemia}` : null],
    ['Dor', t.dor !== null && t.dor !== undefined ? `${t.dor}/10` : null], ['Peso', t.peso ? `${t.peso} kg` : null],
    ['IMC', imc(t.peso, t.altura) ? String(imc(t.peso, t.altura)) : null],
  ]
  return (
    <Card padding="16px">
      <h2 className="ct-tri">Triagem <span>às {horaCurta(t.criado_em)}</span></h2>
      <SeloRisco risco={t.risco} completo />
      {t.queixa && <p>{t.queixa}</p>}
      <dl className="ct-sinais">{itens.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {t.observacoes && <p className="ct-apoio">{t.observacoes}</p>}
    </Card>
  )
}

/** "Estou atrasado": recado na TV (sem tempo) + aviso à recepção. Paciente não recebe WhatsApp de atraso. */
function ModalAtraso({ tv, onClose, onAvisar }: { tv: boolean; onClose: () => void; onAvisar: (min: number) => Promise<void> }) {
  const [min, setMin] = useState(30)
  const [enviando, setEnviando] = useState(false)
  return (
    <Modal titulo="Avisar atraso" onClose={onClose} largura={460}>
      <Field label="Quanto tempo, mais ou menos?">
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[15, 30, 45, 60, 90].map(m => <Chip key={m} ativo={min === m} onClick={() => setMin(m)}>{m < 60 ? `${m} min` : `${m / 60 === 1 ? '1 h' : '1h30'}`}</Chip>)}
        </div>
      </Field>
      <div style={{ fontSize: 13, color: T.text.secondary, margin: '14px 0', lineHeight: 1.5 }}>
        {tv ? 'A TV da sala de espera mostra um recado de atraso (sem tempo nem horário) e a recepção recebe o aviso com o tempo que você escolheu, para orientar quem perguntar.' : 'A recepção recebe o aviso com o tempo que você escolheu, para orientar quem perguntar. O paciente não recebe mensagem.'}
      </div>
      <ModalAcoes>
        <Button variant="secondary" onClick={onClose}>Voltar</Button>
        <Button icon={AlarmClock} disabled={enviando} onClick={async () => { setEnviando(true); await onAvisar(min); setEnviando(false) }}>{enviando ? 'Avisando…' : 'Avisar'}</Button>
      </ModalAcoes>
    </Modal>
  )
}

const CSS = `
.ct { display: grid; grid-template-columns: minmax(0,1fr); gap: 16px; }
.ct-barra { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.ct-atraso { display: inline-flex; align-items: center; gap: 4px; }
.ct-aviso { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px 16px; border-radius: 12px; background: var(--azul-suave); font-size: 13.5px; } .ct-aviso > span { flex: 1 1 220px; }
.ct-grade { display: grid; grid-template-columns: minmax(0,1fr) 312px; gap: 16px; align-items: start; }
.ct-col { display: grid; grid-template-columns: minmax(0,1fr); gap: 16px; min-width: 0; }
.ct-apoio { margin: 0; font-size: 13.5px; line-height: 1.5; color: var(--texto-3); }
.ct-livre { display: flex; flex-wrap: wrap; align-items: center; gap: 16px 24px; } .ct-livre > div { flex: 1 1 260px; min-width: 0; } .ct-livre h2 { margin: 2px 0 4px; font-size: 22px; font-weight: 600; letter-spacing: -.02em; }
.ct-cab { display: flex; align-items: baseline; gap: 8px; margin: 0; padding: 16px 20px 12px; font-size: 15px; font-weight: 600; letter-spacing: -.01em; } .ct-cab span, .ct-det summary span { font-weight: 400; color: var(--texto-3); } .ct-cab em { margin-left: auto; font-style: normal; font-size: 13px; font-weight: 400; color: var(--texto-3); }
.ct-sub { margin: 0; padding: 14px 20px 6px; border-top: 1px solid var(--linha); font-size: 13px; font-weight: 400; color: var(--texto-3); }
.ct-vazio { margin: 0; padding: 0 20px 18px; font-size: 13.5px; color: var(--texto-3); }
.ct-lista { list-style: none; margin: 0; padding: 0; } .ct-lista li { display: flex; align-items: center; gap: 12px; min-height: 46px; padding: 8px 20px; border-top: 1px solid var(--linha); font-size: 13.5px; }
.ct-quem { flex: 1; min-width: 0; line-height: 1.4; } .ct-quem > b { display: block; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ct-quem > span { font-size: 13px; color: var(--texto-3); }
.ct-selos { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 4px; }
.ct-hora { width: 42px; font-variant-numeric: tabular-nums; }
.ct-det + .ct-det { border-top: 1px solid var(--linha); } .ct-det summary { padding: 14px 20px; font-size: 14px; font-weight: 500; cursor: pointer; } .ct-det summary::marker { font-size: 11px; color: var(--texto-3); }
.ct-atual { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; } .ct-atual > .ct-quem { flex: 1 1 240px; } .ct-acoes { display: flex; flex-wrap: wrap; gap: 8px; }
.ct-atual .ct-quem > button { display: block; max-width: 100%; padding: 0; border: 0; background: none; font: inherit; font-size: 19px; font-weight: 600; letter-spacing: -.015em; color: var(--texto); text-align: left; cursor: pointer; } .ct-atual .ct-quem > button:hover { text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 1px; }
.ct-tri { margin: 0 0 6px; font-size: 15px; font-weight: 600; } .ct-tri span { font-size: 13px; font-weight: 400; color: var(--texto-3); } .ct-tri ~ p { margin: 8px 0 0; font-size: 13.5px; line-height: 1.5; }
.ct-sinais { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 10px; margin: 12px 0 0; } .ct-sinais dt { font-size: 13px; color: var(--texto-3); } .ct-sinais dd { margin: 0; font-size: 14px; font-weight: 500; font-variant-numeric: tabular-nums; }
@media (max-width: 1080px) { .ct-grade { grid-template-columns: minmax(0,1fr) 280px; } }
@media (max-width: 900px) { .ct-grade { grid-template-columns: minmax(0,1fr); } }
@media (max-width: 640px) { .ct-acoes, .ct-acoes > button, .ct-livre > button { width: 100%; } }
`
