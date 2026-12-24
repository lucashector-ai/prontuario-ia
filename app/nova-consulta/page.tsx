'use client'
/**
 * Consulta: ouvir em tela cheia azul, revisar o prontuário no claro e assinar.
 *   ?paciente_id=…            já abre com o paciente (agenda, início, ficha)
 *   ?consulta_id=…            abre uma consulta salva para revisar, assinar e fazer os documentos
 *   ?documentos=1             só receita, atestado e exames: não abre a tela de gravação
 *   ?medico_id=…              dono da clínica: em nome de qual médico
 */
import { COLUNAS_MEDICO } from '@/lib/medico-colunas'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { CalendarPlus, FileText, LayoutDashboard, MessageCircle, Mic, Pause, Play, Plus, RotateCcw, Type, UserPlus } from '@/components/icones'
import { AcoesDoCabecalho, Avatar, Button, Card, EmptyState, Switch } from '@/components/ui'
import { OpcaoAzul } from '@/components/azul'
import { confirmar } from '@/components/ui/dialogos'
import { usePageHeader } from '@/components/shell/header-context'
import { BotaoMemed } from '@/components/BotaoMemed'
import { ModalSelecionarPaciente } from '@/components/ModalSelecionarPaciente'
import CardAgendarRetorno from '@/components/retornos/CardAgendarRetorno'
import { BotaoGerarGuia } from '@/components/tiss/BotaoGerarGuia'
import ConversaConsulta from '@/components/ia/ConversaConsulta'
import { ResumoPreConsulta } from '@/components/ia/ResumoPreConsulta'
import { SeletorModeloProntuario } from '@/components/ia/SeletorModeloProntuario'
import { CartaoErro, CartaoOuvindo, CartaoRevisao, EstilosDaConsulta, Gravando, ModalEscrever, type AbaDaConsulta } from '@/components/consulta/Centro'
import { ExamesEAtestado } from '@/components/consulta/Documentos'
import { FichaDaConsulta } from '@/components/consulta/FichaDaConsulta'
import { montarPessoa, usePessoa } from '@/components/consulta/pessoa'
import { ConsultaAzul, mmss, type Momento } from '@/components/consulta/TelasAzuis'
import { useConsulta } from '@/components/consulta/useConsulta'
import { useReceita } from '@/components/consulta/useReceita'
import type { ModeloProntuario } from '@/lib/ai/modelos-prontuario'
import { registrarAcesso } from '@/lib/auditoria'
import { FILTRO_APOIO } from '@/lib/cargos'
import { comDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'
import { PACIENTES_DEMO, pacienteDemo } from '@/lib/demo-dados'
import { log } from '@/lib/logger'
import { supabase } from '@/lib/supabase'

export default function Pagina() {
  return <Suspense fallback={null}><NovaConsulta /></Suspense>
}

function NovaConsulta() {
  const router = useRouter()
  const url = useSearchParams()
  const consultaUrl = url.get('consulta_id'), soDocumentos = url.get('documentos') === '1'
  const [medico, setMedico] = useState<any>(null)
  const [pacientes, setPacientes] = useState<any[]>([])
  const [paciente, setPaciente] = useState<any>(null)
  const [modelo, setModelo] = useState<ModeloProntuario | null>(null)
  const [tela, setTela] = useState<'pronta' | 'encerrada' | null>(null)
  const [minimizada, setMinimizada] = useState(false)
  const [aba, setAba] = useState<AbaDaConsulta>(consultaUrl && soDocumentos ? 'receita' : 'prontuario')
  const [escolhendo, setEscolhendo] = useState(false), [escrevendo, setEscrevendo] = useState(false)
  const [naoAbriu, setNaoAbriu] = useState(false), [semMedico, setSemMedico] = useState(false)

  const c = useConsulta({ medicoId: medico?.id, pacienteId: paciente?.id, especialidade: medico?.especialidade, modelo })
  const { pessoa: daFicha, bruto, anteriores, carregando } = usePessoa(paciente?.id || null)
  // Sem a ficha completa, a tela nunca diz que não há alergia
  const pessoa = useMemo(() => daFicha || (paciente?.nome ? { ...montarPessoa(paciente), ficha: carregando ? 'carregando' as const : 'falhou' as const } : null), [daFicha, paciente, carregando])
  const receita = useReceita({ medico, medicoId: c.medicoDaConsulta, paciente: paciente ? { ...paciente, ...bruto } : null })
  const dicas = useSugestoes(c.transcricao, medico?.especialidade, c.estado === 'ouvindo')

  usePageHeader(pessoa?.nome || (c.estado === 'inicio' ? 'Nova consulta' : 'Consulta sem paciente'),
    pessoa ? [pessoa.idade !== null ? `${pessoa.idade} anos` : null, pessoa.convenio].filter(Boolean).join(', ') || undefined : c.estado === 'inicio' ? 'A IA ouve e escreve, você revisa e assina' : undefined)

  // ── Médico e pacientes ──
  useEffect(() => {
    (async () => {
      if (ehDemo()) {
        setMedico(MEDICO_DEMO)
        setPacientes(PACIENTES_DEMO.map(p => ({ id: p.id, nome: p.nome, telefone: p.telefone, cpf: p.cpf, data_nascimento: p.data_nascimento, convenio: p.convenio, sexo: p.sexo, email: p.email })))
        return
      }
      const admin = localStorage.getItem('clinica_admin')
      const salvo = admin || localStorage.getItem('medico')
      if (!salvo) { router.push('/login'); return }
      const conta = JSON.parse(salvo)
      let med = conta
      if (admin && conta.clinica_id) {
        // Dono da clínica: a consulta fica no nome do médico indicado no link (agenda/consultório)
        // ou do primeiro profissional que atende, nunca de recepção/enfermagem
        const pedido = new URLSearchParams(window.location.search).get('medico_id')
        const base = () => supabase.from('medicos').select(COLUNAS_MEDICO).eq('clinica_id', conta.clinica_id).eq('ativo', true).not('cargo', 'in', FILTRO_APOIO)
        let { data } = await (pedido ? base().eq('id', pedido) : base()).order('criado_em', { ascending: true }).limit(1)
        if (pedido && !data?.length) ({ data } = await base().order('criado_em', { ascending: true }).limit(1))
        if (!data?.length) { setSemMedico(true); return }
        med = data[0]
      }
      setMedico(med)
      try {
        const r = await fetch('/api/pacientes?' + (conta.clinica_id ? 'clinica_id=' + conta.clinica_id : 'medico_id=' + conta.id))
        const d = await r.json()
        setPacientes(Array.isArray(d) ? d : d?.pacientes || d?.data || [])
      } catch (e) { log.error('[nova-consulta] erro carregando pacientes:', e) }
    })()
  }, [router])

  const buscarPaciente = useCallback(async (id: string) => {
    if (ehDemo()) return pacienteDemo(id) || { id }
    return (await supabase.from('pacientes').select('id, nome, telefone, cpf, data_nascimento, convenio').eq('id', id).maybeSingle()).data
  }, [])

  // ── O que veio no link (uma vez) ──
  const lido = useRef(false)
  const { abrir } = c
  useEffect(() => {
    if (lido.current) return
    lido.current = true
    ;(async () => {
      if (consultaUrl) {
        const salva = await abrir(consultaUrl)
        if (!salva) { setNaoAbriu(true); return }
        if (salva.paciente_id) setPaciente(await buscarPaciente(salva.paciente_id))
        registrarAcesso({ acao: 'visualizou', recurso: 'prontuario', recursoId: salva.id, pacienteId: salva.paciente_id || null })
        return
      }
      const id = url.get('paciente_id')
      if (!id) return
      const nome = url.get('paciente_nome')
      const p = nome ? { id, nome, telefone: url.get('paciente_tel') || '' } : await buscarPaciente(id)
      if (!p) return
      setPaciente(p)
      if (!soDocumentos) setTela('pronta')
    })()
  }, [consultaUrl, soDocumentos, url, abrir, buscarPaciente])

  // Dono da clínica abrindo a consulta de outro médico: receita e atestado saem no nome de quem atendeu
  useEffect(() => {
    const id = c.medicoDaConsulta
    if (!id || !medico || medico.id === id || ehDemo() || !localStorage.getItem('clinica_admin')) return
    supabase.from('medicos').select(COLUNAS_MEDICO).eq('id', id).maybeSingle().then(({ data }) => { if (data) setMedico(data) })
  }, [c.medicoDaConsulta, medico])

  // ── Passos ──
  const momento: Momento | null = c.estado === 'ouvindo' ? (minimizada ? null : 'ouvindo') : c.estado === 'escrevendo' ? 'escrevendo'
    : tela === 'encerrada' ? 'encerrada' : tela === 'pronta' && c.estado === 'inicio' && !carregando && !!medico ? 'pronta' : null
  useEffect(() => { if (c.estado === 'ouvindo') { setTela(null); setAba('prontuario') } else setMinimizada(false) }, [c.estado])

  const desistir = async () => {
    if (c.escuta.ouvindo && c.segundos > 3 && !(await confirmar({ titulo: 'Descartar esta gravação?', mensagem: 'O que foi gravado até agora será perdido.', confirmar: 'Descartar', cancelar: 'Continuar', perigo: true }))) return
    c.desistir()
  }
  /** Endereço sem a consulta antiga. O dono da clínica continua no médico que escolheu. */
  const limparEndereco = (pacienteId?: string) => {
    const p = new URLSearchParams()
    if (pacienteId) p.set('paciente_id', pacienteId)
    if (medico?.id && localStorage.getItem('clinica_admin')) p.set('medico_id', medico.id)
    window.history.replaceState(null, '', comDemo('/nova-consulta' + (p.size ? '?' + p : '')))
  }
  const gravarDeNovo = async () => {
    if (c.assinatura === 'rascunho' && !(await confirmar({ titulo: 'Gravar de novo?', mensagem: 'Uma nova consulta começa do zero. Este rascunho continua em Prontuários para assinar.', confirmar: 'Gravar de novo', cancelar: 'Voltar' }))) return
    // O link deixa de apontar para o rascunho antigo: atualizar a página não volta para ele
    limparEndereco(paciente?.id)
    c.recomecar(); setTela('pronta')
  }
  const novaConsulta = async () => {
    if (c.editado && !(await c.salvar()) && !(await confirmar({ titulo: 'Sair sem salvar?', mensagem: 'As últimas mudanças deste prontuário não foram salvas.', confirmar: 'Sair sem salvar', cancelar: 'Voltar', perigo: true }))) return
    c.recomecar(); setTela(null); setPaciente(null); receita.limpar(); setAba('prontuario'); dicas.limpar()
    limparEndereco()
    setEscolhendo(true)
  }
  const assinar = async () => { if (await c.assinar()) { setAba('prontuario'); setTela('encerrada') } }
  if (semMedico) return <div className="c360-pagina"><Card><EmptyState icon={UserPlus} titulo="Falta cadastrar quem atende" descricao="A consulta fica no nome de um profissional. Cadastre o primeiro para começar." acao={<Button onClick={() => router.push('/admin?add=medico')}>Cadastrar profissional</Button>} /></Card></div>
  if (naoAbriu) return <div className="c360-pagina"><Card><EmptyState icon={FileText} titulo="Não encontramos esta consulta" descricao="Ela pode ter sido excluída ou ser de outro médico." acao={<Button onClick={() => router.push(comDemo('/historico'))}>Ver consultas</Button>} /></Card></div>
  if (!medico || (consultaUrl && c.estado === 'inicio')) return <div className="c360-pagina nc" aria-busy="true"><EstilosDaConsulta /><style dangerouslySetInnerHTML={{ __html: CSS }} /><div className="c360-skel" style={{ height: 420, borderRadius: 16 }} /></div>

  const pronto = c.estado === 'pronto' && !!c.prontuario
  const convenio = bruto?.convenio ?? paciente?.convenio ?? pacientes.find(p => p.id === paciente?.id)?.convenio

  return (
    <div className="c360-pagina nc" data-ficha={!!pessoa || undefined}>
      <EstilosDaConsulta /><style dangerouslySetInnerHTML={{ __html: CSS }} />

      <AcoesDoCabecalho>
        {c.estado === 'ouvindo' && <>
          <Gravando c={c} tempo={mmss(c.segundos)} />
          <Button variant="secondary" icon={c.escuta.pausado ? Play : Pause} onClick={c.pausar}>{c.escuta.pausado ? 'Continuar' : 'Pausar'}</Button>
          <Button onClick={c.parar}>Encerrar e revisar</Button>
        </>}
        {pronto && <>
          <Button variant="secondary" icon={Plus} onClick={novaConsulta}>Nova consulta</Button>
          {c.assinatura !== 'assinado' && (c.podeAssinar && (c.assinatura === 'rascunho' || !c.consultaId)
            ? <Button icon={FileText} onClick={assinar} disabled={c.assinando}>{c.assinando ? 'Assinando…' : 'Assinar e finalizar'}</Button>
            : c.editado && <Button onClick={() => c.salvar()} disabled={c.salvando}>{c.salvando ? 'Salvando…' : 'Salvar'}</Button>)}
        </>}
      </AcoesDoCabecalho>

      {pessoa && <div className="nc-ficha"><FichaDaConsulta pessoa={pessoa} anteriores={anteriores} ignorar={c.consultaId} /></div>}

      <div className="nc-centro">
        {/* ── Antes de começar ── */}
        {c.estado === 'inicio' && (
          <Card padding={24}>
            <div className="nc-pessoa">
              {pessoa ? <><Avatar nome={pessoa.nome} src={pessoa.foto} size={44} /><div><b>{pessoa.nome}</b><span>{pessoa.motivo || 'Sem motivo informado na agenda'}</span></div></>
                : <div><b>Quem você vai atender?</b><span>Escolha o paciente para ver a ficha e guardar o prontuário nela.</span></div>}
              <Button variant="secondary" icon={UserPlus} onClick={() => setEscolhendo(true)}>{pessoa ? 'Trocar' : 'Escolher paciente'}</Button>
            </div>
            <div className="nc-preparo">
              <div><h2>Modelo do prontuário</h2><SeletorModeloProntuario especialidade={medico.especialidade} medicoId={medico.id} clinicaId={medico.clinica_id} value={modelo?.id} onChange={setModelo} style={{ maxWidth: 380 }} /></div>
              <Switch checked={dicas.ligadas} onChange={dicas.ligar} label="Sugestões durante a consulta" descricao="Perguntas e alertas da IA enquanto vocês conversam. Só funciona com o texto aparecendo na tela." />
            </div>
            <div className="nc-acoes">
              <Button size="lg" icon={Mic} onClick={() => setTela('pronta')}>Começar consulta</Button>
              <Button size="lg" variant="ghost" icon={Type} onClick={() => setEscrevendo(true)}>Escrever ou colar o texto</Button>
            </div>
          </Card>
        )}

        {c.estado === 'ouvindo' && <CartaoOuvindo c={c} onTelaCheia={() => setMinimizada(false)} />}
        {c.estado === 'erro' && <CartaoErro c={c} onGravar={() => { c.recomecar(); setTela('pronta') }} onEscrever={() => setEscrevendo(true)} />}
        {pronto && <CartaoRevisao key={c.consultaId || 'nova'} c={c} aba={aba} onAba={setAba} medico={medico} pessoa={pessoa} pacienteId={paciente?.id || null} avulso={receita.avulso}
          telefone={bruto?.telefone || paciente?.telefone} nomeModelo={modelo && modelo.nome !== 'SOAP' ? modelo.nome : undefined} onReceitar={receita.receitar} />}
      </div>

      <div className="nc-lado">
        {c.estado === 'inicio' && <>
          {paciente?.id && <ResumoPreConsulta pacienteId={paciente.id} medicoId={medico.id} demo={ehDemo()} />}
          <Card titulo="Sem gravar">
            <p className="nc-apoio" style={{ margin: '0 0 12px' }}>Receita, atestado e pedido de exames não precisam de gravação.</p>
            <BotaoMemed onClick={receita.receitar} />
            <ExamesEAtestado medico={medico} pacienteId={paciente?.id || null} avulso={receita.avulso} prontuario={null} />
          </Card>
        </>}
        {c.estado === 'ouvindo' && dicas.ligadas && (
          <Card titulo="Sugestões da IA">
            {dicas.itens.length ? <ul className="nc-dicas" aria-live="polite">{dicas.itens.map((t, i) => <li key={i}>{t}</li>)}</ul> : <p className="nc-apoio" style={{ margin: 0 }}>As sugestões aparecem conforme a conversa avança.</p>}
          </Card>
        )}
        {pronto && c.prontuario && <>
          {c.transcricao.trim() && (
            <Card titulo="Transcrição" acao={<Button size="sm" variant="ghost" icon={RotateCcw} onClick={gravarDeNovo}>Gravar de novo</Button>}>
              <div className="nc-conversa" tabIndex={0} aria-label="Transcrição da consulta"><ConversaConsulta texto={c.transcricao} compacto /></div>
            </Card>
          )}
          <div id="retorno"><CardAgendarRetorno pacienteId={paciente?.id || null} pacienteNome={paciente?.nome || null} medicoId={c.medicoDaConsulta} consultaId={c.consultaId || undefined} plano={c.prontuario.plano} avaliacao={c.prontuario.avaliacao} /></div>
          {c.consultaId && <BotaoGerarGuia consultaId={c.consultaId} size="md" pacienteConvenio={convenio} />}
        </>}
      </div>

      {escolhendo && (
        <ModalSelecionarPaciente pacientes={pacientes} titulo={paciente ? 'Trocar paciente' : 'Escolher paciente'} onFechar={() => setEscolhendo(false)}
          onSelecionar={p => { setPaciente(p); setEscolhendo(false) }} />
      )}
      {escrevendo && <ModalEscrever c={c} inicial={c.estado === 'erro' ? c.transcricao : ''} onClose={() => { setTela(null); setEscrevendo(false) }} />}
      {receita.modais}

      <ConsultaAzul momento={momento} c={c} pessoa={pessoa} notas={dicas.ligadas ? dicas.itens.slice(0, 3) : undefined}
        onEscrever={() => { setTela(null); setEscrevendo(true) }} onFicha={pessoa ? () => setTela(null) : undefined}
        onFechar={() => setTela(null)} onVer={() => setMinimizada(true)} onDesistir={desistir}
        encerrada={<>
          <OpcaoAzul principal icone={Mic} titulo="Começar outra consulta" onClick={novaConsulta} />
          {paciente?.id && <OpcaoAzul icone={CalendarPlus} titulo="Marcar retorno" onClick={() => { setTela(null); setTimeout(() => document.getElementById('retorno')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60) }} />}
          <OpcaoAzul icone={MessageCircle} titulo="Escrever orientações" apoio={pessoa ? `Para mandar a ${pessoa.primeiro}` : undefined} onClick={() => { setTela(null); setAba('orientacoes') }} />
          <OpcaoAzul icone={LayoutDashboard} titulo="Voltar ao início" href={comDemo('/dashboard')} />
        </>} />
    </div>
  )
}

/** Foco, alertas e perguntas da IA durante a conversa. Depende do texto ao vivo. */
function useSugestoes(transcricao: string, especialidade: string | undefined, ouvindo: boolean) {
  const [ligadas, ligar] = useState(false)
  const [itens, setItens] = useState<string[]>([])
  const buscando = useRef(false)
  useEffect(() => {
    if (!ligadas || !ouvindo || transcricao.trim().length < 50) return
    const t = setTimeout(async () => {
      if (buscando.current) return
      if (ehDemo()) { setItens(['Foco: caracterizar a queixa principal', 'Perguntar sobre sinais de alarme', 'Investigar a qualidade do sono']); return }
      buscando.current = true
      try {
        const r = await fetch('/api/sugestoes-consulta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ transcricao, especialidade: especialidade || '' }) })
        const d = await r.json()
        const novos = [...(d.alertas || []).map((a: string) => 'Atenção: ' + a), ...(d.foco ? ['Foco: ' + d.foco] : []), ...(d.sugestoes || []).slice(0, 3)]
        if (novos.length) setItens(novos)
      } catch (e) { log.error(e) }
      finally { buscando.current = false }
    }, 3000)
    return () => clearTimeout(t)
  }, [transcricao, ligadas, ouvindo, especialidade])
  return { ligadas, ligar, itens, limpar: () => setItens([]) }
}

const CSS = `
.nc { display: grid; grid-template-columns: minmax(0,1fr) 312px; gap: 16px; align-items: start; }
.nc[data-ficha] { grid-template-columns: 248px minmax(0,1fr) 312px; }
.nc-pessoa { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; } .nc-pessoa > div { flex: 1 1 220px; min-width: 0; line-height: 1.4; }
.nc-pessoa > div b { display: block; font-size: 17px; font-weight: 600; letter-spacing: -.01em; } .nc-pessoa > div span { font-size: 14px; color: var(--texto-2); }
.nc-preparo { display: grid; gap: 20px; margin: 20px 0; padding: 20px 0; border-block: 1px solid var(--linha); } .nc-preparo h2 { margin-bottom: 8px; font-size: 14px; }
.nc-dicas { margin: 0; padding: 0; list-style: none; display: grid; gap: 10px; font-size: 13.5px; line-height: 1.5; }
.nc:has(> .nc-lado:empty) { grid-template-columns: minmax(0,1fr); } .nc[data-ficha]:has(> .nc-lado:empty) { grid-template-columns: 248px minmax(0,1fr); }
@media (max-width: 1240px) { .nc[data-ficha], .nc[data-ficha]:has(> .nc-lado:empty) { grid-template-columns: minmax(0,1fr) 280px; } .nc[data-ficha] .nc-centro { grid-column: 1; grid-row: 1 / span 2; } .nc[data-ficha] .nc-ficha { grid-column: 2; grid-row: 1; } .nc[data-ficha] .nc-lado { grid-column: 2; } }
@media (max-width: 960px) { .nc, .nc[data-ficha], .nc[data-ficha]:has(> .nc-lado:empty) { grid-template-columns: minmax(0,1fr); } .nc[data-ficha] .nc-centro, .nc[data-ficha] .nc-ficha, .nc[data-ficha] .nc-lado { grid-column: 1; grid-row: auto; } }
`
