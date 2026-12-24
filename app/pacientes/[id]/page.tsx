'use client'
/** Ficha do paciente: resumo, consultas, agenda, prontuário e linha do tempo, com alergias e medicamentos sempre à vista. */
import { FILTRO_APOIO } from '@/lib/cargos'
import { COLUNAS_MEDICO } from '@/lib/medico-colunas'
import { useCallback, useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { CalendarPlus, Camera, ChevronLeft, Mic, Receipt, Send, Stethoscope, TriangleAlert, Users } from '@/components/icones'
import AcessosDoPaciente from '@/components/auditoria/AcessosDoPaciente'
import { BotaoMemed } from '@/components/BotaoMemed'
import { BotaoPortalPaciente } from '@/components/BotaoPortalPaciente'
import ModalEnviarFormulario from '@/components/formularios/ModalEnviarFormulario'
import { MemedPrescricao } from '@/components/MemedPrescricao'
import { ArquivosDoPaciente } from '@/components/pacientes/ArquivosDoPaciente'
import { EstiloGestao } from '@/components/pacientes/base'
import { AbaAgenda, AbaConsultas, AbaFinanceiro, LinhaDoTempo, Prescricoes, UltimasConsultas } from '@/components/pacientes/ficha/abas'
import { AgendarConsulta, EditarCadastro, type NovoAgendamento } from '@/components/pacientes/ficha/janelas'
import { Lateral, separar } from '@/components/pacientes/ficha/Lateral'
import { CSS_FICHA, LinkPdf, Registro } from '@/components/pacientes/ficha/registro'
import { calcularIdade, comTratamento, dataCurta, horaMin, urlNovaConsulta } from '@/components/pacientes/formatos'
import { usePageHeader } from '@/components/shell/header-context'
import { AcoesDoCabecalho, Avatar, Badge, Button, Card, EmptyState, Icon, Modal, Tabs } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { registrarAcesso } from '@/lib/auditoria'
import { normalizarConvenio } from '@/lib/convenios'
import { avisoDemo, comDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'
import { log } from '@/lib/logger'
import { supabase } from '@/lib/supabase'
import { fichaDemo } from '../demo'

type Aba = 'overview' | 'consultas' | 'agendamentos' | 'prontuario' | 'timeline' | 'financeiro'
const JSON_ = { 'Content-Type': 'application/json' }
const SEM_REDE = 'Não deu para salvar. Confira a conexão e tente de novo.'

export default function PacienteDetalhe() {
  const router = useRouter()
  const id = useParams().id as string
  const [medico, setMedico] = useState<any>(null)
  const [medicoLogado, setMedicoLogado] = useState<any>(null) // quem assina na Memed e envia formulário
  const [paciente, setPaciente] = useState<any>(null)
  const [consultas, setConsultas] = useState<any[]>([])
  const [agendamentos, setAgendamentos] = useState<any[]>([])
  const [prescricoes, setPrescricoes] = useState<any[]>([])
  const [comandas, setComandas] = useState<any[]>([])
  const [carregandoComandas, setCarregandoComandas] = useState(false)
  const [nomes, setNomes] = useState<Record<string, string>>({})
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'erro' | 'sem_paciente'>('carregando')
  const [aba, setAba] = useState<Aba>('overview')
  const [consultaAberta, setConsultaAberta] = useState<any>(null)
  const [janela, setJanela] = useState<'editar' | 'agendar' | 'formulario' | 'quem_receita' | 'memed' | null>(null)
  const [quemReceita, setQuemReceita] = useState<string | null>(null)   // a conta da clínica escolhe o médico
  const [salvando, setSalvando] = useState(false)
  const [erroJanela, setErroJanela] = useState('')
  const [enviandoFoto, setEnviandoFoto] = useState(false)
  // Modo demonstração: ficha fictícia, nada é lido nem gravado no banco
  const [demo, setDemo] = useState(false)
  const abrirJanela = (j: typeof janela) => { setErroJanela(''); setJanela(j) }

  useEffect(() => {
    (async () => {
      if (ehDemo()) { setMedicoLogado(MEDICO_DEMO); return }
      const ca = localStorage.getItem('clinica_admin')
      if (ca) {
        // Administrador: formulários saem pelo primeiro médico ativo; na receita ele escolhe o médico
        const admin = JSON.parse(ca)
        if (admin.clinica_id) {
          const { data } = await supabase.from('medicos').select(COLUNAS_MEDICO).eq('clinica_id', admin.clinica_id).not('cargo', 'in', FILTRO_APOIO).eq('ativo', true).order('criado_em').limit(1).maybeSingle()
          if (data) { setMedicoLogado(data); return }
        }
      }
      const m = localStorage.getItem('medico')
      if (m) setMedicoLogado(JSON.parse(m))
    })()
  }, [])

  const carregar = useCallback(async (med: any) => {
    setEstado('carregando')
    try {
      // Administrador vê as consultas de todos os médicos da clínica
      let ids = [med.id]
      const ca = localStorage.getItem('clinica_admin'), admin = ca ? JSON.parse(ca) : null
      if (admin?.clinica_id) {
        const { data } = await supabase.from('medicos').select('id, nome').eq('clinica_id', admin.clinica_id).not('cargo', 'in', FILTRO_APOIO).eq('ativo', true)
        if (data?.length) { ids = data.map((m: any) => m.id); setNomes(Object.fromEntries(data.map((m: any) => [m.id, m.nome]))) }
      } else if (med.nome) setNomes({ [med.id]: med.nome })
      const [pR, cR, aR] = await Promise.all([
        fetch('/api/pacientes/' + id),
        supabase.from('consultas').select('*').eq('paciente_id', id).in('medico_id', ids).order('criado_em', { ascending: false }),
        fetch('/api/agendamentos?paciente_id=' + id),
      ])
      const p = await pR.json().catch(() => ({})), a = await aR.json().catch(() => ({}))
      if (!p.paciente) { setEstado(pR.status === 404 || pR.status === 403 ? 'sem_paciente' : 'erro'); return }
      if (cR.error) { log.error('Consultas do paciente não carregaram', cR.error); notificar('As consultas não carregaram. Atualize a página para tentar de novo.', 'erro') }
      setPaciente(p.paciente); setConsultas(cR.data || []); setAgendamentos(a.agendamentos || []); setEstado('ok')
    } catch (e) { log.error('Ficha não carregou', e); setEstado('erro') }
  }, [id])

  useEffect(() => {
    if (ehDemo()) {
      const f = fichaDemo(id) || fichaDemo('demo-pac-1')!
      setDemo(true); setMedico(MEDICO_DEMO); setPaciente(f.paciente); setConsultas(f.consultas); setAgendamentos(f.agendamentos)
      setNomes({ [MEDICO_DEMO.id]: MEDICO_DEMO.nome }); setEstado('ok')
      return
    }
    const m = localStorage.getItem('clinica_admin') || localStorage.getItem('medico')
    if (!m) { router.push('/login'); return }
    const med = JSON.parse(m); setMedico(med); carregar(med)
  }, [id, router, carregar])

  const pid = paciente?.id
  const carregarPrescricoes = useCallback(async () => {
    if (!pid || ehDemo()) return
    try { setPrescricoes((await (await fetch('/api/prescricoes?paciente_id=' + pid)).json()).prescricoes || []) } catch (e) { log.error(e) }
  }, [pid])
  useEffect(() => {
    if (!pid) return
    // Auditoria (LGPD/CFM): abrir a ficha
    registrarAcesso({ acao: 'visualizou', recurso: 'paciente', recursoId: pid, pacienteId: pid })
    carregarPrescricoes()
    if (ehDemo()) return
    setCarregandoComandas(true)
    fetch('/api/comandas?paciente_id=' + pid).then(r => r.json()).then(d => setComandas(d.comandas || [])).catch(e => log.error(e)).finally(() => setCarregandoComandas(false))
  }, [pid, carregarPrescricoes])
  useEffect(() => {
    if (consultaAberta?.id) registrarAcesso({ acao: 'visualizou', recurso: 'prontuario', recursoId: consultaAberta.id, pacienteId: id })
  }, [consultaAberta?.id, id])
  const auditarPdf = (consultaId: string) => registrarAcesso({ acao: 'exportou', recurso: 'prontuario', recursoId: consultaId, pacienteId: id, detalhes: { formato: 'PDF' } })

  async function novaComanda() {
    if (demo) { avisoDemo(); return }
    try {
      const d = await (await fetch('/api/comandas', { method: 'POST', headers: JSON_, body: JSON.stringify({ paciente_id: pid, medico_id: paciente.medico_id || null, clinica_id: paciente.clinica_id || null }) })).json()
      if (!d.comanda?.id) throw new Error(d.error)
      router.push('/comandas/' + d.comanda.id)
    } catch (e: any) { notificar(e.message || 'A comanda não foi criada. Tente de novo.', 'erro') }
  }

  async function salvarCadastro(f: any) {
    if (demo) { setJanela(null); avisoDemo(); return }
    setSalvando(true); setErroJanela('')
    try {
      const d = await (await fetch('/api/pacientes/' + id, { method: 'PATCH', headers: JSON_, body: JSON.stringify(f) })).json()
      if (!d.paciente) throw new Error(d.error || SEM_REDE)
      registrarAcesso({ acao: 'editou', recurso: 'paciente', recursoId: id, pacienteId: id, detalhes: { campos: Object.keys(f).filter(k => (f[k] ?? '') !== (paciente?.[k] ?? '')) } })
      setPaciente(d.paciente); setJanela(null); notificar('Cadastro atualizado')
    } catch (e: any) { setErroJanela(e instanceof TypeError ? SEM_REDE : e.message || SEM_REDE) }
    finally { setSalvando(false) }
  }

  async function agendar(f: NovoAgendamento) {
    if (demo) { setJanela(null); avisoDemo('Demonstração: o agendamento não foi criado.'); return }
    setSalvando(true); setErroJanela('')
    try {
      const d = await (await fetch('/api/agendamentos', { method: 'POST', headers: JSON_, body: JSON.stringify({ ...f, data_hora: new Date(f.data_hora).toISOString(), paciente_id: id, medico_id: medico.id, status: 'agendado' }) })).json()
      if (!d.agendamento) throw new Error(d.error || SEM_REDE)
      setAgendamentos(l => [...l, d.agendamento]); setJanela(null); notificar('Consulta agendada')
    } catch (e: any) { setErroJanela(e instanceof TypeError ? SEM_REDE : e.message || SEM_REDE) }
    finally { setSalvando(false) }
  }

  async function mudarAgendamento(agId: string, status: string) {
    if (demo) { avisoDemo(); return }
    try {
      const d = await (await fetch('/api/agendamentos', { method: 'PATCH', headers: JSON_, body: JSON.stringify({ id: agId, status }) })).json()
      if (!d.agendamento) throw new Error(d.error)
      setAgendamentos(l => l.map(a => a.id === agId ? d.agendamento : a))
    } catch (e: any) { notificar(e instanceof TypeError ? SEM_REDE : e.message || SEM_REDE, 'erro') }
  }

  async function excluirAgendamento(agId: string) {
    if (demo) { avisoDemo(); return }
    if (!(await confirmar({ titulo: 'Excluir este agendamento?', mensagem: 'Ele sai da agenda e do histórico do paciente.', confirmar: 'Excluir', perigo: true }))) return
    try {
      const r = await fetch('/api/agendamentos?id=' + agId, { method: 'DELETE' })
      if (!r.ok) throw new Error()
      setAgendamentos(l => l.filter(a => a.id !== agId))
    } catch { notificar('O agendamento não foi excluído. Tente de novo.', 'erro') }
  }

  function trocarFoto(file?: File) {
    if (!file || !paciente) return
    if (demo) { avisoDemo('Demonstração: a foto não foi enviada.'); return }
    setEnviandoFoto(true)
    const leitor = new FileReader()
    leitor.onerror = () => { setEnviandoFoto(false); notificar('A foto não abriu. Tente outro arquivo.', 'erro') }
    leitor.onload = async () => {
      const foto = leitor.result as string
      try {
        const r = await fetch('/api/pacientes/' + id, { method: 'PATCH', headers: JSON_, body: JSON.stringify({ foto_url: foto }) })
        if (!r.ok) throw new Error()
        setPaciente((p: any) => ({ ...p, foto_url: foto }))
        const tel = paciente.telefone?.replace(/\D/g, '')
        if (tel) await supabase.from('whatsapp_conversas').update({ foto_url: foto }).or(`telefone.eq.${tel},telefone.eq.+${tel},telefone.eq.55${tel}`)
      } catch { notificar('A foto não foi salva. Tente uma imagem menor.', 'erro') }
      setEnviandoFoto(false)
    }
    leitor.readAsDataURL(file)
  }

  const idade = calcularIdade(paciente?.data_nascimento)
  const inicioHoje = new Date(); inicioHoje.setHours(0, 0, 0, 0)
  const proxima = agendamentos.filter(a => (a.status === 'agendado' || a.status === 'confirmado') && new Date(a.data_hora) >= inicioHoje).sort((a, b) => new Date(a.data_hora).getTime() - new Date(b.data_hora).getTime())[0]
  const ativos = agendamentos.filter(a => a.status !== 'cancelado').length
  const medicoDe = (mid: string) => comTratamento(nomes[mid])
  const pdf = (c: any) => <LinkPdf c={c} medicoId={medico?.id} demo={demo} onAbrir={auditarPdf} />
  const memed = () => demo ? avisoDemo('Demonstração: a prescrição Memed abre só na conta real.') : abrirJanela(Object.keys(nomes).length > 1 ? 'quem_receita' : 'memed')
  usePageHeader('Ficha do paciente', paciente?.nome)

  const voltar = <Link suppressHydrationWarning className="gc-link" href={comDemo('/pacientes')} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, justifySelf: 'start' }}><Icon icon={ChevronLeft} size={15} />Pacientes</Link>

  if (estado !== 'ok') return (
    <div className="c360-pagina gc">
      <EstiloGestao />{voltar}
      {estado === 'carregando' ? <div className="gc-duas" role="status" aria-label="Carregando a ficha"><div className="c360-skel" style={{ height: 420, borderRadius: 16 }} /><div className="c360-skel" style={{ height: 420, borderRadius: 16 }} /></div>
        : <Card>{estado === 'erro'
          ? <EmptyState icon={Users} titulo="A ficha não carregou" descricao="Confira a conexão com a internet e tente de novo." acao={<Button variant="secondary" onClick={() => carregar(medico)}>Tentar de novo</Button>} />
          : <EmptyState icon={Users} titulo="Paciente não encontrado" descricao="O cadastro pode ter sido excluído ou ser de outra clínica." acao={<Button variant="secondary" onClick={() => router.push(comDemo('/pacientes'))}>Ver pacientes</Button>} />}</Card>}
    </div>
  )

  return (
    <div className="c360-pagina gc">
      <EstiloGestao /><style dangerouslySetInnerHTML={{ __html: CSS_FICHA }} />
      <AcoesDoCabecalho>
        <Button variant="secondary" icon={CalendarPlus} onClick={() => abrirJanela('agendar')}>Agendar</Button>
        <Button icon={Mic} onClick={() => router.push(comDemo(urlNovaConsulta(paciente)))}>Iniciar consulta</Button>
      </AcoesDoCabecalho>
      {voltar}

      <div className="gc-duas">
        <div className="gc-coluna">
          <Card padding={0}>
            <div className="ficha-cabeca">
              <label className="ficha-foto" title="Trocar foto">
                <Avatar nome={paciente.nome || '?'} size={56} src={paciente.foto_url} />
                <span className="cam">{enviandoFoto ? '…' : <Icon icon={Camera} size={13} />}</span>
                <input type="file" accept="image/*" aria-label="Trocar foto" disabled={enviandoFoto} style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', cursor: 'pointer' }} onChange={e => { trocarFoto(e.target.files?.[0]); e.target.value = '' }} />
              </label>
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <h2>{paciente.nome}</h2>
                <p>{[idade !== null && `${idade} anos`, paciente.sexo?.toLowerCase(), normalizarConvenio(paciente.convenio)].filter(Boolean).join(', ')}</p>
              </div>
              {proxima ? <Badge tone="info" dot>{proxima.tipo === 'retorno' ? 'Retorno' : 'Consulta'} em {dataCurta(proxima.data_hora)}, {horaMin(proxima.data_hora)}</Badge> : <Badge dot>Sem consulta marcada</Badge>}
            </div>
            {/* Em tela estreita a coluna lateral desce: a alergia continua no topo */}
            {paciente.alergias?.trim() && <div className="ficha-alergia"><Icon icon={TriangleAlert} size={18} style={{ flexShrink: 0 }} />Alergia: {separar(paciente.alergias).join(', ')}</div>}
            <div className="ficha-atalhos">
              <BotaoMemed onClick={memed} />
              <Button variant="secondary" icon={Send} onClick={() => abrirJanela('formulario')}>Enviar formulário</Button>
              <BotaoPortalPaciente paciente={paciente} demo={demo} />
              <Button variant="secondary" icon={Receipt} onClick={() => router.push(comDemo(`/orcamentos?novo=1&paciente_id=${pid}`))}>Orçamento</Button>
            </div>
            <div style={{ padding: '0 20px 16px', overflowX: 'auto' }}>
              <Tabs style={{ marginBottom: 0 }} ativa={aba} onChange={t => setAba(t as Aba)} tabs={[
                { id: 'overview', label: 'Resumo' }, { id: 'consultas', label: `Consultas ${consultas.length}` }, { id: 'agendamentos', label: `Agenda ${ativos}` },
                { id: 'prontuario', label: 'Prontuário' }, { id: 'timeline', label: 'Linha do tempo' },
              ]} />
            </div>
          </Card>

          {aba === 'overview' && <>
            <UltimasConsultas consultas={consultas} medico={medicoDe} onAbrir={c => { setConsultaAberta(c); setAba('consultas') }} onTodas={() => setAba('consultas')} />
            <Prescricoes lista={prescricoes} />
            <ArquivosDoPaciente pacienteId={pid} />
            <AcessosDoPaciente pacienteId={pid} />
          </>}
          {aba === 'consultas' && <AbaConsultas consultas={consultas} aberta={consultaAberta} medico={medicoDe} onEscolher={setConsultaAberta}
            detalhe={consultaAberta && <Registro key={consultaAberta.id} c={consultaAberta} medico={medicoDe(consultaAberta.medico_id)} pdf={pdf(consultaAberta)} />} />}
          {aba === 'agendamentos' && <AbaAgenda ags={agendamentos} onNovo={() => abrirJanela('agendar')} onMudar={mudarAgendamento} onExcluir={excluirAgendamento} />}
          {aba === 'prontuario' && (consultas.length ? consultas.map(c => (
            <Card key={c.id} padding={0}><Registro c={c} medico={medicoDe(c.medico_id)} pdf={pdf(c)}><div><BotaoMemed onClick={memed} variant="compact" /></div></Registro></Card>
          )) : <Card><EmptyState icon={Stethoscope} titulo="Prontuário vazio" descricao="As consultas registradas aparecem aqui por inteiro." /></Card>)}
          {aba === 'timeline' && <LinhaDoTempo consultas={consultas} pdf={pdf} />}
          {/* Aba sem botão: o módulo financeiro está desligado */}
          {aba === 'financeiro' && <AbaFinanceiro comandas={comandas} carregando={carregandoComandas} onNova={novaComanda} onAbrir={c => router.push(comDemo('/comandas/' + c))} />}
        </div>
        <Lateral p={paciente} idade={idade} onEditar={() => abrirJanela('editar')} />
      </div>

      {janela === 'editar' && <EditarCadastro paciente={paciente} salvando={salvando} erro={erroJanela} onFechar={() => setJanela(null)} onSalvar={salvarCadastro} />}
      {janela === 'agendar' && <AgendarConsulta nome={paciente.nome} salvando={salvando} erro={erroJanela} onFechar={() => setJanela(null)} onSalvar={agendar} />}
      {janela === 'formulario' && medicoLogado && (
        <ModalEnviarFormulario clinicaId={medicoLogado.clinica_id} medicoId={medicoLogado.id} paciente={{ id: pid, nome: paciente.nome, telefone: paciente.telefone, email: paciente.email }} onFechar={() => setJanela(null)} />
      )}
      {janela === 'quem_receita' && (
        <Modal titulo="Quem vai receitar?" onClose={() => setJanela(null)} largura={420}>
          <p style={{ margin: '0 0 14px', fontSize: 14, color: 'var(--texto-2)', lineHeight: 1.5 }}>A receita sai no nome e com a assinatura deste médico.</p>
          <div style={{ display: 'grid', gap: 8 }}>
            {Object.keys(nomes).map(mid => <Button key={mid} variant="secondary" onClick={() => { setQuemReceita(mid); setJanela('memed') }}>{medicoDe(mid)}</Button>)}
          </div>
        </Modal>
      )}
      {janela === 'memed' && medicoLogado && (
        <MemedPrescricao medicoId={quemReceita || medicoLogado.id} onClose={() => setJanela(null)}
          paciente={{ id: pid, nome: paciente.nome, cpf: paciente.cpf, data_nascimento: paciente.data_nascimento, sexo: paciente.sexo, telefone: paciente.telefone, email: paciente.email, endereco: paciente.endereco, cidade: paciente.cidade }}
          onPrescricaoGerada={dados => {
            // No nome de quem receitou, que pode não ser o médico do cadastro do paciente
            fetch('/api/prescricoes', { method: 'POST', headers: JSON_, body: JSON.stringify({ paciente_id: pid, medico_id: quemReceita || medicoLogado.id, clinica_id: paciente.clinica_id || null, dados_memed: dados }) })
              .then(r => { if (!r.ok) throw new Error('prescricoes ' + r.status); return carregarPrescricoes() })
              .catch(e => { log.error('Prescrição não foi salva', e); notificar('A receita foi feita na Memed, mas não ficou guardada na ficha.', 'erro') })
          }} />
      )}
    </div>
  )
}
