'use client'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { CalendarClock, ChevronLeft, ChevronRight, DoorOpen, Ban, Hourglass, Plus, SlidersHorizontal, UserCheck, X } from '@/components/icones'
import { usePageHeader } from '@/components/shell/header-context'
import { AcoesDoCabecalho, Button, Card, Drawer, IconButton, SegmentedControl } from '@/components/ui'
import type { BadgeTone } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { periodoDaHora } from '@/components/confirmacoes/modelos'
import { CardConfirmacoesPendentes } from '@/components/confirmacoes/CardConfirmacoesPendentes'
import { montarDia } from '@/components/inicio/dia'
import { Agendar, FORM_VAZIO, type FormAgenda, type PlanoSala } from '@/components/agenda/Agendar'
import { Bloquear, BLOQUEIO_VAZIO, type FormBloqueio } from '@/components/agenda/Bloquear'
import { concluirConsulta } from '@/components/agenda/concluir'
import { CSS_DETALHE, Detalhe } from '@/components/agenda/Detalhe'
import { CSS_GRADE, Grade } from '@/components/agenda/Grade'
import { ColunaDeApoio, contarFiltros, CSS_LATERAL, FaixaDaSemana, FILTROS_VAZIOS, MiniCalendario, PainelFiltros, type Filtros } from '@/components/agenda/Lateral'
import { AdicionarEspera, CSS_LISTAS, GavetaEspera, HorarioLiberado } from '@/components/agenda/ListaEspera'
import { CSS_MES, Mes } from '@/components/agenda/Mes'
import { PedidosOnline } from '@/components/agenda/PedidosOnline'
import {
  bloqueiosDoDia, chaveTipo, colunasDaSemana, diasDaSemana, ehAniversario, ehDiaInteiro, faltaConfirmar, fmtHora, FORM_ESPERA_VAZIO, gradeDoMes, mesmoDia, nomeCurto,
  ordenarEspera, paraCampoLocal, STATUS, TIPOS, tituloIntervalo, type Prof, type TipoKey, type Visao,
} from '@/components/agenda/comum'
import { dadosDemo } from '@/components/agenda/demo'
import { riscosDaAgenda } from '@/lib/agenda/riscoFalta'
import type { Atendimento } from '@/lib/atendimento/comum'
import { useFila } from '@/lib/atendimento/useFila'
import { FILTRO_APOIO, veClinicaToda } from '@/lib/cargos'
import { copiarTexto } from '@/lib/copiar'
import { avisoDemo, comDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'
import { tokens } from '@/lib/design-tokens'
import { log } from '@/lib/logger'
import { lerTudo } from '@/lib/ler-tudo'
import { supabase } from '@/lib/supabase'

const D = tokens.data
/** Cor de quem ainda não escolheu a sua. */
const CORES_PROF = [D.purple, D.green, D.orange, D.pink, D.blue]
const COM_PACIENTE = '*, pacientes(nome, data_nascimento, telefone, convenio)'
const SEM_REDE = 'Sem conexão com a internet. Confira e tente de novo.'
const guardado = (chave: string) => { try { return JSON.parse(localStorage.getItem(chave) || 'null') } catch { return null } }
const diaISO = (d: Date) => paraCampoLocal(d).slice(0, 10)

type Janela = 'filtros' | 'espera' | 'nova-espera' | 'pedidos' | 'confirmar' | 'bloqueio' | null

function AgendaContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  // ?demo=1 ou modo demonstração já ativo nesta aba (lib/demo.ts)
  const demo = searchParams?.get('demo') === '1' || ehDemo()

  // ── Dados ──
  const [medico, setMedico] = useState<any>(null)
  const [veTodos, setVeTodos] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [erroCarga, setErroCarga] = useState(false)
  const [pacientes, setPacientes] = useState<any[]>([])
  const [agendamentos, setAgendamentos] = useState<any[]>([])
  const [medicosClinica, setMedicosClinica] = useState<any[]>([])
  const [bloqueios, setBloqueios] = useState<any[]>([])
  const [procedimentos, setProcedimentos] = useState<any[]>([])
  const [listaEspera, setListaEspera] = useState<any[]>([])
  const [avisoEspera, setAvisoEspera] = useState('')
  const [pedidos, setPedidos] = useState<any[]>([])
  const [filaDemo, setFilaDemo] = useState<Atendimento[]>([])
  // Opção "oferecer vaga da lista" de cada profissional (sem opção salva = ligada)
  const [ofertaPorMedico, setOfertaPorMedico] = useState<Record<string, boolean>>({})
  const { fila } = useFila(veTodos ? null : medico?.id, !!medico && !demo)

  // ── Tela ──
  const [agora, setAgora] = useState<Date | null>(null)
  const [dia, setDia] = useState<Date>(() => new Date(0))
  const [mes, setMes] = useState<Date>(() => new Date(0))
  const [visaoEscolhida, setVisao] = useState<Visao>('semana')
  const [largura, setLargura] = useState(1440)
  const [fds, setFds] = useState<boolean | null>(null)
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_VAZIOS)
  const [selId, setSelId] = useState<string | null>(null)
  const [janela, setJanela] = useState<Janela>(null)
  const fechar = () => setJanela(null)

  // ── Formulários ──
  const [aberto, setAberto] = useState<{ ag?: any; tele?: boolean } | null>(null)
  const [form, setForm] = useState<FormAgenda>(FORM_VAZIO)
  const [plano, setPlano] = useState<PlanoSala | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [sala, setSala] = useState({ id: '', link: '' })
  const [criandoSala, setCriandoSala] = useState(false)
  const [encaixeId, setEncaixeId] = useState<string | null>(null) // item da lista de espera virando consulta
  const [formBloqueio, setFormBloqueio] = useState<FormBloqueio>(BLOQUEIO_VAZIO)
  const [formEspera, setFormEspera] = useState(FORM_ESPERA_VAZIO)
  const [vaga, setVaga] = useState<{ ag: any; sugestoes: any[] } | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null) // id do item sendo gravado em uma lista
  const [enviandoPre, setEnviandoPre] = useState(false)
  const [reservasDoDia, setReservasDoDia] = useState<{ dia: string; locais: Record<string, string> }>({ dia: '', locais: {} })

  const celular = largura < 768, comLateral = largura >= 1240
  // No celular a semana de sete colunas não cabe: vale a visão do dia
  const visao: Visao = celular ? 'dia' : visaoEscolhida

  useEffect(() => {
    const medir = () => setLargura(window.innerWidth)
    medir(); window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [])

  const irPara = useCallback((d: Date) => { setDia(d); setMes(d) }, [])

  const abrirForm = useCallback((date?: Date, campos: Partial<FormAgenda> = {}, tele = false) => {
    const d = date ? new Date(date) : new Date()
    if (!date) d.setMinutes(Math.ceil((d.getMinutes() + 1) / 15) * 15, 0, 0)
    // Sem hora escolhida, abre às 8h. Quem clicou num horário da grade fica com ele, mesmo antes das 7h.
    if (!date && d.getHours() < 7) d.setHours(8, 0, 0, 0)
    setSala({ id: '', link: '' }); setEncaixeId(null); setPlano(null)
    setForm({ ...FORM_VAZIO, data_hora: paraCampoLocal(d), ...campos })
    setAberto({ tele })
  }, [])

  // Primeira abertura: hoje, ou a data pedida no endereço, e os atalhos de outras telas
  const iniciou = useRef(false)
  useEffect(() => {
    if (!iniciou.current) {
      iniciou.current = true
      const p = new URLSearchParams(window.location.search), hoje = new Date()
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p.get('data') || '')
      const pedida = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 9) : null
      setAgora(hoje)
      irPara(pedida && pedida > hoje ? pedida : hoje)
      if (p.get('pedidos') === '1') setJanela('pedidos')
      const novo = p.get('novo') === '1', tele = p.get('nova_teleconsulta') === '1'
      if (novo || tele) {
        // ?novo=1&paciente_id=&medico_id=&tipo=&data=AAAA-MM-DD&motivo=
        let quando = pedida || undefined
        if (quando && quando < hoje) { quando = new Date(hoje); quando.setHours(quando.getHours() + 1, 0, 0, 0) }
        const campos: Partial<FormAgenda> = {}
        for (const k of ['paciente_id', 'medico_id', 'tipo', 'motivo'] as const) { const v = p.get(k); if (v) campos[k] = v }
        abrirForm(quando, campos, tele)
        window.history.replaceState({}, '', ehDemo() ? '/agenda?demo=1' : '/agenda')
      }
    }
    const t = setInterval(() => setAgora(new Date()), 60000)
    return () => clearInterval(t)
  }, [abrirForm, irPara])

  // ?ag=<id> abre o horário no dia dele
  useEffect(() => {
    const id = searchParams?.get('ag')
    const ag = id && agendamentos.find(a => a.id === id)
    if (!ag) return
    irPara(new Date(ag.data_hora)); setSelId(ag.id)
    const url = new URL(window.location.href)
    url.searchParams.delete('ag')
    window.history.replaceState({}, '', url.toString())
  }, [searchParams, agendamentos, irPara])

  // ── Carga ──
  const carregarListaEspera = async (ids: string[]) => {
    try {
      const d = await (await fetch('/api/lista-espera?medico_ids=' + ids.join(','))).json()
      setListaEspera(ordenarEspera(d.itens || [])); setAvisoEspera(d.aviso || '')
    } catch { /* a lista é complementar: não derruba a agenda */ }
    const pares = await Promise.all(ids.map(id =>
      fetch('/api/confirmacoes/config?so_config=1&medico_id=' + id).then(r => r.json())
        .then(d => [id, d.config?.oferecer_vaga_lista !== false] as const).catch(() => [id, true] as const)))
    setOfertaPorMedico(Object.fromEntries(pares))
  }

  const carregarDados = useCallback(async (med: any, todos: boolean) => {
    setCarregando(true); setErroCarga(false)
    try {
      // Dono e equipe de apoio (recepção, enfermagem) veem a agenda de todos os profissionais da clínica
      let ids: string[] = [med.id]
      if (todos && med.clinica_id) {
        const { data } = await supabase.from('medicos').select('id').eq('clinica_id', med.clinica_id).not('cargo', 'in', FILTRO_APOIO).eq('ativo', true)
        if (data?.length) ids = data.map((m: any) => m.id)
      }
      const clinicaId = guardado('clinica_admin')?.clinica_id || guardado('medico')?.clinica_id
      const [pacs, ags, meds] = await Promise.all([
        // De mil em mil: sem isso o banco corta a lista e somem os horários mais novos
        lerTudo((a, b) => {
          const q = supabase.from('pacientes').select('id, nome, data_nascimento, telefone, medico_id', { count: 'exact' })
          return (todos && med.clinica_id ? q.or(`clinica_id.eq.${med.clinica_id},medico_id.in.(${ids.join(',')})`) : q.in('medico_id', ids)).order('nome').order('id').range(a, b)
        }),
        lerTudo((a, b) => supabase.from('agendamentos').select(COM_PACIENTE, { count: 'exact' }).in('medico_id', ids).order('data_hora').order('id').range(a, b)),
        supabase.from('medicos').select('id, nome, cor').in('id', ids).eq('ativo', true).not('cargo', 'in', FILTRO_APOIO).order('nome'),
      ])
      setPacientes(pacs); setAgendamentos(ags); setMedicosClinica(meds.data || [])
      carregarListaEspera(ids)
      fetch('/api/bloqueios?' + (clinicaId ? 'clinica_id=' + clinicaId : 'medico_id=' + med.id)).then(r => { if (!r.ok) throw new Error(); return r.json() }).then(j => setBloqueios(j.bloqueios || []))
        .catch(() => notificar('Os horários bloqueados não carregaram. Atualize a página antes de marcar.', 'erro'))
      fetch('/api/agenda-publica/pedidos').then(r => r.ok ? r.json() : { pedidos: [] }).then(j => setPedidos(j.pedidos || [])).catch(() => {})
      if (clinicaId) fetch('/api/procedimentos?clinica_id=' + clinicaId).then(r => r.json()).then(j => setProcedimentos(j.procedimentos || [])).catch(() => {})
    } catch (e: any) { log.error('Erro ao carregar agenda:', e?.message); setErroCarga(true) } finally { setCarregando(false) }
  }, [])

  useEffect(() => {
    if (demo) {
      const d = dadosDemo()
      setMedico(MEDICO_DEMO); setVeTodos(true); setPacientes(d.pacientes); setAgendamentos(d.agendamentos); setMedicosClinica(d.medicos)
      setListaEspera(ordenarEspera(d.listaEspera)); setBloqueios(d.bloqueios); setPedidos(d.pedidos); setFilaDemo(d.fila); setCarregando(false)
      return
    }
    const dono = guardado('clinica_admin'), med = dono || guardado('medico')
    if (!med) { router.push('/login'); return }
    const todos = veClinicaToda(med.cargo, !!dono)
    setMedico(med); setVeTodos(todos)
    carregarDados(med, todos)
  }, [router, demo, carregarDados])

  // ── Derivados ──
  const profs: Prof[] = useMemo(() => medicosClinica.map((m: any, i: number) => ({ id: m.id, nome: m.nome || 'Profissional', cor: m.cor || CORES_PROF[i % CORES_PROF.length] })), [medicosClinica])
  const nomeProf = (id: string) => profs.find(p => p.id === id)?.nome || (id === medico?.id ? medico?.nome : '') || ''
  const riscos = useMemo(() => riscosDaAgenda(agendamentos), [agendamentos])
  const aConfirmar = useMemo(() => (agora ? faltaConfirmar(agendamentos, riscos, agora) : []), [agendamentos, riscos, agora])
  const visiveis = useMemo(() => {
    const busca = filtros.paciente.trim().toLowerCase()
    return agendamentos.filter(a => (filtros.status === 'todos' || a.status === filtros.status) && !filtros.tiposOff.includes(chaveTipo(a))
      && (!busca || (a.pacientes?.nome || a.paciente_nome || '').toLowerCase().includes(busca)) && !(a.medico_id && filtros.profsOff.includes(a.medico_id)))
  }, [agendamentos, filtros])
  const comConsulta = useMemo(() => new Set(visiveis.filter(a => a.status !== 'cancelado').map(a => new Date(a.data_hora).toDateString())), [visiveis])
  const profsVisiveis = profs.filter(p => !filtros.profsOff.includes(p.id))

  const semana = diasDaSemana(dia)
  const colunas = visao === 'dia' ? [dia] : colunasDaSemana(semana, agendamentos, agora, dia, fds)
  const intervalo = visao === 'mes' ? tituloIntervalo('mes', [mes]) : tituloIntervalo(visao, colunas)
  usePageHeader('Agenda', agora ? intervalo : '')
  const chaves = new Set((visao === 'mes' ? gradeDoMes(mes).filter(d => d.getMonth() === mes.getMonth()) : colunas).map(d => d.toDateString()))
  const contarProf = (id: string) => agendamentos.filter(a => a.medico_id === id && a.status !== 'cancelado' && chaves.has(new Date(a.data_hora).toDateString())).length

  const sel = selId ? agendamentos.find(a => a.id === selId) : null
  const abrir = (ag: any) => { setSelId(ag.id); setJanela(null) }

  const navegar = (dir: number) => {
    const hoje = new Date()
    if (visao === 'dia') { irPara(new Date(dia.getFullYear(), dia.getMonth(), dia.getDate() + dir)); return }
    if (visao === 'mes') { const m = new Date(mes.getFullYear(), mes.getMonth() + dir, 1); irPara(m.getMonth() === hoje.getMonth() && m.getFullYear() === hoje.getFullYear() ? hoje : m); return }
    // Outra semana começa na segunda; a de hoje volta para hoje
    const seg = new Date(semana[0].getFullYear(), semana[0].getMonth(), semana[0].getDate() + dir * 7)
    irPara(diasDaSemana(hoje)[0].toDateString() === seg.toDateString() ? hoje : seg)
  }
  const UNIDADE = { dia: 'Dia', semana: 'Semana', mes: 'Mês' }[visao], anterior = `${UNIDADE} anterior`, proximo = visao === 'semana' ? 'Próxima semana' : `Próximo ${UNIDADE.toLowerCase()}`

  /** Situação do horário. Hoje, a fila da recepção vale mais que o status da agenda. */
  const situacaoDe = (ag: any): { texto: string; tom: BadgeTone } => {
    const s = STATUS[ag.status] || STATUS.agendado
    if (!agora || new Date(ag.data_hora) < new Date(agora.getFullYear(), agora.getMonth(), agora.getDate())) return { texto: s.label, tom: s.tone }
    const daFila = (demo ? filaDemo : fila?.atendimentos || []).filter(a => a.agendamento_id === ag.id)
    const conferido = ag.status === 'confirmado' ? { ...ag, confirmacao_24h_status: 'confirmado' } : ag
    return montarDia([conferido], daFila, agora.getTime())[0].situacao
  }

  // Sala reservada para o horário aberto
  const diaSel = sel ? diaISO(new Date(sel.data_hora)) : ''
  useEffect(() => {
    if (!diaSel || demo) return
    let vale = true
    fetch('/api/salas?dia=' + diaSel).then(r => (r.ok ? r.json() : null)).then(j => {
      if (!vale || !j) return
      const nomes = new Map((j.salas || []).map((s: any) => [s.id, s.nome]))
      setReservasDoDia({ dia: diaSel, locais: Object.fromEntries((j.reservas || []).filter((r: any) => r.agendamento?.id && r.consultorio_id).map((r: any) => [r.agendamento.id, nomes.get(r.consultorio_id) || ''])) })
    }).catch(() => {})
    return () => { vale = false }
  }, [diaSel, demo])

  // Comanda financeira desligada para o novo Financeiro.
  // const gerarComandaDoAgendamento = async (ag: any) => {
  //   if (!ag?.id) return
  //   try {
  //     const r = await fetch('/api/comandas', {
  //       method: 'POST',
  //       headers: { 'Content-Type': 'application/json' },
  //       body: JSON.stringify({ paciente_id: ag.paciente_id, medico_id: ag.medico_id || null, clinica_id: medico?.clinica_id || null, agendamento_id: ag.id }),
  //     })
  //     const d = await r.json()
  //     if (d.error) { notificar('Não foi possível gerar a comanda. Tente de novo.', 'erro'); return }
  //     if (d.comanda?.id) router.push('/comandas/' + d.comanda.id)
  //   } catch { notificar(SEM_REDE, 'erro') }
  // }

  // ── Marcar e editar ──
  const editar = (ag: any) => {
    setSala({ id: '', link: '' }); setEncaixeId(null); setPlano(null)
    setForm({
      paciente_id: ag.paciente_id || '', medico_id: ag.medico_id || '', procedimento_id: ag.procedimento_id || '', data_hora: paraCampoLocal(new Date(ag.data_hora)),
      tipo: ag.tipo || 'consulta', motivo: ag.motivo || '', observacoes: ag.observacoes || '', duracao: String(ag.duracao || '30'),
    })
    setAberto({ ag })
  }

  /** De quem é o horário: o escolhido, senão o do paciente, senão o primeiro da clínica. */
  const profissionalDoForm = async (): Promise<string> => {
    if (!veTodos) return medico.id
    if (form.medico_id) return form.medico_id
    const doPaciente = pacientes.find(p => p.id === form.paciente_id)?.medico_id
    if (doPaciente) return doPaciente
    if (medicosClinica.some(m => m.id === medico.id)) return medico.id   // quem administra e atende
    const { data } = await supabase.from('medicos').select('id').eq('clinica_id', medico.clinica_id).not('cargo', 'in', FILTRO_APOIO).eq('ativo', true).order('criado_em').limit(1).maybeSingle()
    return (data as any)?.id || medico.id
  }

  const criarSala = async () => {
    if (!medico || sala.link) return
    if (demo) { setSala({ id: 'demo', link: window.location.origin + '/sala/demo' }); return }
    setCriandoSala(true)
    try {
      const r = await fetch('/api/teleconsulta', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ medico_id: await profissionalDoForm(), paciente_id: form.paciente_id || null, titulo: form.motivo || 'Teleconsulta' }),
      })
      const d = await r.json()
      if (!d.teleconsulta) throw new Error(d.error || 'sem sala')
      setSala({ id: d.teleconsulta.sala_id, link: window.location.origin + '/sala/' + d.teleconsulta.sala_id })
    } catch (e: any) { log.error('Erro criando sala:', e?.message); notificar('Não foi possível criar a sala de vídeo. Tente de novo.', 'erro') } finally { setCriandoSala(false) }
  }

  const removerSala = async () => {
    // Encerra a sala no servidor para não sobrar no painel de teleconsultas
    if (sala.id && !demo) {
      try {
        const { data: tc } = await supabase.from('teleconsultas').select('id').eq('sala_id', sala.id).maybeSingle()
        if (tc?.id) await supabase.from('teleconsultas').update({ status: 'encerrada', encerrada_em: new Date().toISOString() }).eq('id', tc.id)
      } catch (e) { log.error('Erro removendo sala:', e) }
    }
    setSala({ id: '', link: '' })
  }

  const copiar = (texto: string, aviso: string) => copiarTexto(texto, aviso, 'Não foi possível copiar. Selecione o link e copie.')

  const enviarSala = async () => {
    const pac = pacientes.find(p => p.id === form.paciente_id)
    const dono = await profissionalDoForm(), quem = nomeProf(dono) || medico?.nome || ''
    const texto = `Olá! ${quem} convidou você para uma teleconsulta.\n\nEntre pelo link, sem instalar nada:\n${sala.link}`
    if (!pac?.telefone) { copiar(texto, 'Paciente sem telefone. A mensagem foi copiada.'); return }
    if (demo) { avisoDemo('Demonstração: nada foi enviado.'); return }
    try {
      const r = await fetch('/api/whatsapp/enviar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ telefone: pac.telefone, texto, medico_id: dono }) })
      if (r.ok) notificar('Link enviado pelo WhatsApp')
      else notificar('Não foi possível enviar. Copie o link e envie por outro meio.', 'erro')
    } catch { notificar(SEM_REDE, 'erro') }
  }

  // Sala e equipamentos para o horário escolhido, ou o conflito com os horários livres
  const agEditado = aberto?.ag
  useEffect(() => {
    setPlano(null)
    if (!aberto || demo || !form.data_hora || !medico) return
    let vale = true
    const t = setTimeout(() => {
      fetch('/api/salas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        acao: 'planejar', medico_id: form.medico_id || agEditado?.medico_id || medico.id, procedimento_id: form.procedimento_id || null,
        inicio: new Date(form.data_hora).toISOString(), duracao: Number(form.duracao) || 30, agendamento_id: agEditado?.id || null,
      }) }).then(r => (r.ok ? r.json() : null)).then(p => { if (vale) setPlano(p && !p.sem_salas ? p : null) }).catch(() => {})
    }, 400)
    return () => { vale = false; clearTimeout(t) }
  }, [aberto, agEditado, form.data_hora, form.duracao, form.procedimento_id, form.medico_id, demo, medico])

  /** Reserva sala e equipamentos do horário salvo; avisa se não deu. */
  const reservarSala = async (id: string) => {
    try {
      const r = await fetch('/api/salas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'reservar', agendamento_id: id }) })
      const p = await r.json().catch(() => null)
      if (p?.conflito) notificar('Horário salvo, mas sem sala ou equipamento: ' + p.conflito, 'erro')
    } catch { /* a reserva pode ser refeita em Salas */ }
  }

  const trocar = (ag: any) => setAgendamentos(l => l.map(a => (a.id === ag.id ? { ...a, ...ag } : a)))
  const concluirForm = (ag: any) => { setAberto(null); irPara(new Date(ag.data_hora)); setSelId(ag.id) }

  // Trava desde o clique: a gravação só começa depois das confirmações
  const salvandoForm = useRef(false)
  const salvar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (salvandoForm.current) return
    salvandoForm.current = true
    try { await gravarForm() } finally { salvandoForm.current = false }
  }
  const gravarForm = async () => {
    const quando = new Date(form.data_hora)
    if (isNaN(quando.getTime())) { notificar('Escolha a data e a hora.', 'erro'); return }
    const ag = aberto?.ag
    // O mesmo profissional vale para conferir o bloqueio e para gravar
    const doProf = ag ? form.medico_id || ag.medico_id : await profissionalDoForm(), ate = new Date(quando.getTime() + (Number(form.duracao) || 30) * 60000)
    const bloqueio = bloqueiosDoDia(bloqueios, quando).find(b => (!b.medico_id || b.medico_id === doProf) && new Date(b.data_inicio) < ate && new Date(b.data_fim) > quando)
    if (bloqueio && !(await confirmar({ titulo: 'Horário bloqueado', mensagem: `Este horário está bloqueado${bloqueio.motivo ? `: ${bloqueio.motivo}` : ''}. Marcar mesmo assim?`, confirmar: 'Marcar mesmo assim' }))) return
    if (plano?.conflito && !(await confirmar({ titulo: 'Sala ou equipamento ocupado', mensagem: plano.conflito + ' Salvar mesmo assim, sem reservar?', confirmar: 'Salvar sem reservar' }))) return

    const campos = { paciente_id: form.paciente_id || null, procedimento_id: form.procedimento_id || null, data_hora: quando.toISOString(), tipo: form.tipo, motivo: form.motivo, observacoes: form.observacoes, duracao: form.duracao }
    if (demo) {
      const p = pacientes.find(x => x.id === form.paciente_id)
      const novo = { ...campos, medico_id: doProf, pacientes: p ? { nome: p.nome, telefone: p.telefone, convenio: p.convenio } : null }
      const salvo = ag ? { ...ag, ...novo } : { id: 'demo-' + Date.now(), status: 'agendado', criado_em: new Date().toISOString(), meet_link: sala.link || null, ...novo }
      if (ag) trocar(salvo)
      else { setAgendamentos(l => [...l, salvo]); if (encaixeId) setListaEspera(l => l.filter(w => w.id !== encaixeId)) }
      concluirForm(salvo); avisoDemo()
      return
    }
    setSalvando(true)
    try {
      const { data, error } = ag
        // Quem vê a agenda de todos também pode passar o horário para outro profissional
        ? await supabase.from('agendamentos').update({ ...campos, ...(veTodos && form.medico_id ? { medico_id: form.medico_id } : {}) }).eq('id', ag.id).select(COM_PACIENTE).single()
        : await supabase.from('agendamentos').insert({ ...campos, medico_id: doProf, status: 'agendado', meet_link: sala.link || null, meet_code: sala.id || null }).select(COM_PACIENTE).single()
      if (error || !data) { log.error('Erro ao salvar agendamento:', error?.message); notificar('Não foi possível salvar o horário. Confira a internet e tente de novo.', 'erro'); return }
      const salvo: any = data
      if (ag) trocar(salvo)
      else setAgendamentos(l => [...l, salvo])
      reservarSala(salvo.id)
      if (!ag && encaixeId) marcarEsperaAgendada(encaixeId, salvo.id)
      concluirForm(salvo)
      notificar(ag ? 'Horário atualizado' : 'Consulta marcada')
    } catch { notificar(SEM_REDE, 'erro') } finally { setSalvando(false) }
  }

  const excluir = async (id: string) => {
    if (!(await confirmar({ titulo: 'Excluir este horário?', mensagem: 'Ele some da agenda. Para manter o registro, use “Cancelar consulta”.', confirmar: 'Excluir', perigo: true }))) return
    if (!demo) {
      const { error } = await supabase.from('agendamentos').delete().eq('id', id)
      if (error) { notificar('Não foi possível excluir. Tente de novo.', 'erro'); return }
    }
    setAgendamentos(l => l.filter(a => a.id !== id)); setSelId(null)
    if (demo) avisoDemo()
    else notificar('Horário excluído')
  }

  const mudarStatus = async (ag: any, status: string): Promise<boolean> => {
    if (demo) { trocar({ id: ag.id, status, ...(status === 'confirmado' ? { confirmado_via: 'manual', confirmado_em: new Date().toISOString() } : {}) }); avisoDemo() } else {
      setOcupado(ag.id)
      try {
        // Confirmação guarda quando e como; em banco sem essas colunas, grava só a situação
        const extra = status === 'confirmado' ? { confirmado_em: new Date().toISOString(), confirmado_via: 'manual' } : {}
        const gravar = (c: any) => supabase.from('agendamentos').update(c).eq('id', ag.id).select(COM_PACIENTE).single()
        let { data, error } = await gravar({ status, ...extra })
        if (error && status === 'confirmado') ({ data, error } = await gravar({ status }))
        if (error || !data) { notificar('Não foi possível mudar a situação. Tente de novo.', 'erro'); return false }
        trocar(data)
        notificar({ confirmado: 'Presença confirmada', faltou: 'Falta registrada', cancelado: 'Consulta cancelada' }[status] || 'Situação atualizada')
      } catch { notificar(SEM_REDE, 'erro'); return false } finally { setOcupado(null) }
    }
    if (status === 'cancelado' || status === 'faltou') sugerirVaga(ag)
    return true
  }

  const cancelar = async (ag: any) => {
    if (!(await confirmar({ titulo: 'Cancelar esta consulta?', mensagem: 'O horário volta a ficar livre e o registro continua na agenda.', confirmar: 'Cancelar consulta', cancelar: 'Voltar', perigo: true }))) return
    mudarStatus(ag, 'cancelado')
  }

  const enviarPre = async (ag: any) => {
    if (demo) { trocar({ id: ag.id, pre_consulta_enviada: true }); avisoDemo('Demonstração: nada foi enviado.'); return }
    setEnviandoPre(true)
    try {
      const d = await (await fetch('/api/sofia/preatendimento', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agendamento_id: ag.id }) })).json()
      if (!d.ok) { notificar(d.error || 'Não foi possível enviar o pré-atendimento. Tente de novo.', 'erro'); return }
      trocar({ id: ag.id, pre_consulta_enviada: true })
      notificar(d.total_perguntas ? `A Sofia vai fazer ${d.total_perguntas} perguntas ao paciente` : 'Pré-atendimento enviado')
    } catch { notificar(SEM_REDE, 'erro') } finally { setEnviandoPre(false) }
  }

  const iniciarConsulta = (ag: any) => {
    const p = new URLSearchParams()
    if (ag.paciente_id) p.set('paciente_id', ag.paciente_id)
    if (ag.medico_id) p.set('medico_id', ag.medico_id)
    if (ag.pacientes?.nome) p.set('paciente_nome', ag.pacientes.nome)
    if (ag.pacientes?.telefone) p.set('paciente_tel', ag.pacientes.telefone)
    router.push(comDemo('/nova-consulta?' + p.toString()))
  }

  // ── Bloqueios ──
  const abrirBloqueio = () => {
    const d = diaISO(agora && dia < agora ? agora : dia)
    setFormBloqueio({ ...BLOQUEIO_VAZIO, medico_id: (medicosClinica.find(m => m.id === medico?.id) || medicosClinica[0] || medico)?.id || '', data: d, data_inicio: d, data_fim: d })
    setJanela('bloqueio')
  }

  const salvarBloqueio = async () => {
    const f = formBloqueio, periodo = f.tipo === 'periodo', recorrente = !periodo && f.recorrente
    const erro = !f.medico_id ? 'Escolha o profissional.'
      : periodo ? (!f.data_inicio || !f.data_fim ? 'Escolha as duas datas.' : f.data_fim < f.data_inicio ? 'A data final precisa ser depois da inicial.' : '')
      : !f.data ? 'Escolha a data.' : f.tipo === 'horario' && !(f.hora_fim > f.hora_inicio) ? 'A hora final precisa ser depois da inicial.'
      : recorrente && !f.dias_semana.length ? 'Escolha em quais dias da semana repetir.' : ''
    if (erro) { notificar(erro, 'erro'); return }
    const [de, ate] = f.tipo === 'horario' ? [`${f.data}T${f.hora_inicio}:00`, `${f.data}T${f.hora_fim}:00`] : periodo ? [`${f.data_inicio}T00:00:00`, `${f.data_fim}T23:59:59`] : [`${f.data}T00:00:00`, `${f.data}T23:59:59`]
    const corpo = {
      medico_id: f.medico_id, clinica_id: guardado('clinica_admin')?.clinica_id || guardado('medico')?.clinica_id, data_inicio: new Date(de).toISOString(), data_fim: new Date(ate).toISOString(),
      motivo: f.motivo || null, recorrente, dias_semana: recorrente ? f.dias_semana.join(',') : null,
    }
    if (demo) { setBloqueios(l => [...l, { ...corpo, id: 'demo-' + Date.now() }]); fechar(); avisoDemo(); return }
    setSalvando(true)
    try {
      const d = await (await fetch('/api/bloqueios', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })).json()
      if (!d.bloqueio) { notificar(d.error || 'Não foi possível bloquear. Tente de novo.', 'erro'); return }
      setBloqueios(l => [...l, d.bloqueio]); fechar(); notificar('Horário bloqueado')
    } catch { notificar(SEM_REDE, 'erro') } finally { setSalvando(false) }
  }

  const removerBloqueio = async (b: any) => {
    const quando = ehDiaInteiro(b) ? 'dia inteiro' : `${fmtHora(new Date(b.data_inicio))} a ${fmtHora(new Date(b.data_fim))}`
    if (!(await confirmar({ titulo: 'Remover este bloqueio?', mensagem: `${b.motivo || 'Bloqueio'}, ${quando}. ${b.recorrente ? 'Ele se repete toda semana e sai de todas elas.' : 'O horário volta a ficar livre para marcar.'}`, confirmar: 'Remover' }))) return
    if (!demo) {
      const r = await fetch('/api/bloqueios?id=' + b.id, { method: 'DELETE' }).catch(() => null)
      if (!r?.ok) { notificar('Não foi possível remover o bloqueio. Tente de novo.', 'erro'); return }
    }
    setBloqueios(l => l.filter(x => x.id !== b.id))
    if (demo) avisoDemo()
    else notificar('Bloqueio removido')
  }

  // ── Lista de espera ──
  /** Horário liberado: até três pessoas da lista que combinam com o dia e o período. */
  const sugerirVaga = (ag: any) => {
    const d = new Date(ag.data_hora)
    if (d.getTime() <= Date.now() || (ag.medico_id && ofertaPorMedico[ag.medico_id] === false)) return
    const per = periodoDaHora(d.getHours())
    const sugestoes = listaEspera.filter(w => {
      if (w.status !== 'aguardando' || (ag.medico_id && w.medico_id && w.medico_id !== ag.medico_id)) return false
      const dias: number[] = Array.isArray(w.preferencia_dias) ? w.preferencia_dias : []
      return (!dias.length || dias.includes(d.getDay())) && (!w.preferencia_periodo || w.preferencia_periodo === 'qualquer' || w.preferencia_periodo === per)
    }).slice(0, 3)
    if (!sugestoes.length) return
    setVaga({ ag, sugestoes })
    if (!comLateral) setSelId(null)   // a gaveta do detalhe ficaria por cima da sugestão
  }

  const marcarEsperaAgendada = async (id: string, agendamentoId: string) => {
    setListaEspera(l => l.filter(w => w.id !== id))
    try {
      await fetch('/api/lista-espera', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status: 'agendado', agendamento_id: agendamentoId }) })
    } catch { /* o item já saiu da lista na tela */ }
  }

  const oferecer = async (w: any, ag: any) => {
    const marcar = () => {
      const f = (l: any[]) => l.map(x => (x.id === w.id ? { ...x, status: 'oferecido' } : x))
      setListaEspera(f); setVaga(v => v && { ...v, sugestoes: f(v.sugestoes) })
    }
    if (demo) { marcar(); avisoDemo('Demonstração: a oferta não foi enviada.'); return }
    setOcupado(w.id)
    try {
      const r = await fetch('/api/lista-espera/oferecer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ item_id: w.id, data_hora: ag.data_hora, duracao: Number(ag.duracao) || 30, medico_id: ag.medico_id }) })
      const d = await r.json()
      if (!r.ok) { notificar(d.error || 'Não foi possível enviar a oferta. Tente de novo.', 'erro'); return }
      marcar(); notificar(`Horário oferecido a ${(w.nome || w.pacientes?.nome || 'paciente').split(' ')[0]} pelo WhatsApp`)
    } catch { notificar(SEM_REDE, 'erro') } finally { setOcupado(null) }
  }

  /** Abre o agendamento já preenchido com a pessoa da lista. */
  const encaixar = (w: any, ag?: any) => {
    setJanela(null); setVaga(null)
    abrirForm(ag ? new Date(ag.data_hora) : undefined, {
      paciente_id: w.paciente_id || '', tipo: w.tipo || 'consulta', medico_id: ag?.medico_id || w.medico_id || '', duracao: ag?.duracao ? String(ag.duracao) : '30',
      motivo: w.paciente_id ? w.observacao || '' : `Encaixe: ${w.nome}${w.telefone ? ', ' + w.telefone : ''}`,
    })
    setEncaixeId(w.id)
  }

  const salvarEspera = async () => {
    const f = formEspera, pac = f.modo === 'paciente' ? pacientes.find(p => p.id === f.paciente_id) : null
    const erro = f.modo === 'paciente' ? (pac ? '' : 'Escolha o paciente.') : !f.nome.trim() ? 'Digite o nome.' : f.telefone.replace(/\D/g, '').length < 10 ? 'Digite o telefone com DDD.' : ''
    if (erro) { notificar(erro, 'erro'); return }
    const item = {
      medico_id: f.medico_id || pac?.medico_id || medicosClinica[0]?.id || medico?.id, paciente_id: pac?.id || null, nome: pac?.nome || f.nome.trim(), telefone: pac?.telefone || f.telefone.trim() || null,
      tipo: f.tipo, preferencia_dias: f.preferencia_dias, preferencia_periodo: f.preferencia_periodo, prioridade: Number(f.prioridade) || 0, observacao: f.observacao.trim() || null,
    }
    if (demo) { setListaEspera(l => ordenarEspera([...l, { ...item, id: 'demo-' + Date.now(), status: 'aguardando', criado_em: new Date().toISOString() }])); setJanela('espera'); avisoDemo(); return }
    setSalvando(true)
    try {
      const r = await fetch('/api/lista-espera', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item) })
      const d = await r.json()
      if (!r.ok) { notificar(d.error || 'Não foi possível adicionar. Tente de novo.', 'erro'); return }
      setListaEspera(l => ordenarEspera([...l, d.item])); setJanela('espera'); notificar(`${item.nome.split(' ')[0]} entrou na lista de espera`)
    } catch { notificar(SEM_REDE, 'erro') } finally { setSalvando(false) }
  }

  const removerEspera = async (w: any) => {
    if (!(await confirmar({ titulo: 'Remover da lista de espera?', mensagem: `${w.nome || 'Este paciente'} deixa de receber ofertas de horário.`, confirmar: 'Remover', perigo: true }))) return
    if (!demo) {
      const r = await fetch('/api/lista-espera?id=' + w.id, { method: 'DELETE' }).catch(() => null)
      if (!r?.ok) { notificar('Não foi possível remover. Tente de novo.', 'erro'); return }
    }
    setListaEspera(l => l.filter(x => x.id !== w.id))
    if (demo) avisoDemo()
    else notificar('Removido da lista de espera')
  }

  const concluir = async (ag: any) => {
    if (ocupado) return
    if (demo) { trocar({ id: ag.id, status: 'realizado' }); avisoDemo(); return }
    setOcupado(ag.id)
    if (await concluirConsulta(ag)) trocar({ id: ag.id, status: 'realizado' })
    setOcupado(null)
  }

  // ── Pedidos da agenda online ──
  const responderPedido = async (p: any, acao: 'confirmar' | 'rejeitar') => {
    if (acao === 'rejeitar' && !(await confirmar({ titulo: 'Recusar este pedido?', mensagem: 'O horário volta a ficar livre. Se quiser, avise o paciente em Mensagens.', confirmar: 'Recusar', perigo: true }))) return
    if (demo) {
      setPedidos(l => l.filter(x => x.id !== p.id))
      if (acao === 'confirmar') setAgendamentos(l => [...l, { id: 'demo-' + Date.now(), medico_id: p.medico_id, paciente_id: null, pacientes: { nome: p.nome_paciente, telefone: p.telefone }, data_hora: p.data_hora, duracao: '30', tipo: 'consulta', status: 'agendado', motivo: p.motivo, criado_em: new Date().toISOString() }])
      avisoDemo(); return
    }
    setOcupado(p.id)
    try {
      const r = await fetch('/api/agenda-publica/pedidos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: p.id, acao }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { notificar(j.error || 'Não foi possível responder o pedido. Tente de novo.', 'erro'); return }
      setPedidos(l => l.filter(x => x.id !== p.id))
      notificar(acao === 'confirmar' ? 'Consulta confirmada e colocada na agenda' : 'Pedido recusado')
      if (acao === 'confirmar') carregarDados(medico, veTodos)
    } catch { notificar(SEM_REDE, 'erro') } finally { setOcupado(null) }
  }

  // ── Partes da tela ──
  const navegacao = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      <IconButton icon={ChevronLeft} size={34} onClick={() => navegar(-1)} aria-label={anterior} title={anterior} />
      <Button variant="secondary" onClick={() => irPara(new Date())}>Hoje</Button>
      <IconButton icon={ChevronRight} size={34} onClick={() => navegar(1)} aria-label={proximo} title={proximo} />
    </div>
  )
  const calendario = <MiniCalendario mes={mes} onMes={dir => setMes(new Date(mes.getFullYear(), mes.getMonth() + dir, 1))} dia={dia} semana={visao === 'semana' ? semana : []} agora={agora} comConsulta={comConsulta} onDia={d => { irPara(d); if (visao === 'mes') setVisao('dia'); if (janela === 'filtros') fechar() }} />
  const painelFiltros = <PainelFiltros f={filtros} onF={setFiltros} profs={profs} contar={contarProf} fds={colunas.length === 7} onFds={visao === 'semana' ? setFds : undefined} />
  const detalhe = sel && (
    <Detalhe ag={sel} situacao={situacaoDe(sel)} profissional={nomeProf(sel.medico_id)} procedimento={procedimentos.find(p => p.id === sel.procedimento_id)?.nome} local={reservasDoDia.dia === diaSel ? reservasDoDia.locais[sel.id] : undefined}
      risco={riscos.get(sel.id)} preEnviado={!!sel.pre_consulta_enviada} enviandoPre={enviandoPre} onFicha={() => router.push(comDemo('/pacientes/' + sel.paciente_id))} onIniciar={() => iniciarConsulta(sel)} onRemarcar={() => editar(sel)}
      onMensagem={() => router.push(comDemo('/chat'))} onStatus={s => (s === 'cancelado' ? cancelar(sel) : mudarStatus(sel, s))} onRealizada={() => concluir(sel)} onPre={() => enviarPre(sel)} onExcluir={() => excluir(sel.id)} />
  )
  const legenda = (
    <div className="ag-legenda"><div className="ag-rotulo">Tipos</div>{(Object.keys(TIPOS) as TipoKey[]).map(k => <div key={k}><i style={{ background: TIPOS[k].marca }} />{TIPOS[k].label}</div>)}</div>
  )
  const profEscolhido = profsVisiveis.length === profs.length ? 'todos' : profsVisiveis.length === 1 ? profsVisiveis[0].id : 'varios'
  const nFiltros = contarFiltros(filtros)
  // Entre o celular e a coluna de apoio, os botões ficam curtos para caber em uma linha
  const curto = !comLateral && !celular
  const icone = <I,>(i: I) => (curto ? undefined : i)
  const conta = (n: number) => (n > 0 ? <span className="ag-conta">{n}</span> : null)
  const nova = () => abrirForm(agora && dia > agora && !mesmoDia(dia, agora) && visao === 'dia' ? new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), 9) : undefined)

  return (
    <div className="ag-pagina">
      <style dangerouslySetInnerHTML={{ __html: CSS_PAGINA + CSS_GRADE + CSS_MES + CSS_LATERAL + CSS_DETALHE + CSS_LISTAS }} />
      <AcoesDoCabecalho>
        {!celular && navegacao}
        {!celular && <SegmentedControl options={[{ value: 'dia', label: 'Dia' }, { value: 'semana', label: 'Semana' }, { value: 'mes', label: 'Mês' }]} value={visao} onChange={setVisao} />}
        <Button icon={Plus} onClick={nova}>Agendar</Button>
      </AcoesDoCabecalho>

      {celular && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><h2 className="ag-h2" style={{ flex: 1, fontSize: 16 }}>{agora ? intervalo : ''}</h2>{navegacao}</div>
          <FaixaDaSemana dias={semana} dia={dia} agora={agora} comConsulta={comConsulta} onDia={irPara} />
        </>
      )}

      <div className="ag-barra">
        {!celular && profs.length > 1 && profs.length < 5 && (
          <SegmentedControl options={[{ value: 'todos', label: 'Todos' }, ...profs.map(p => ({ value: p.id, label: nomeCurto(p.nome) }))]} value={profEscolhido}
            onChange={v => setFiltros(f => ({ ...f, profsOff: v === 'todos' ? [] : profs.filter(p => p.id !== v).map(p => p.id) }))} />
        )}
        <span className="vao" />
        {!comLateral && <Button variant="secondary" icon={SlidersHorizontal} onClick={() => setJanela('filtros')} aria-label="Calendário e filtros">Filtros{conta(nFiltros)}</Button>}
        {pedidos.length > 0 && <Button variant="secondary" icon={icone(CalendarClock)} onClick={() => setJanela('pedidos')}>{curto ? 'Pedidos' : 'Pedidos online'}{conta(pedidos.length)}</Button>}
        {aConfirmar.length > 0 && <Button variant="secondary" icon={icone(UserCheck)} onClick={() => setJanela('confirmar')}>{curto ? 'Confirmar' : 'Confirmar presença'}{conta(aConfirmar.length)}</Button>}
        <Button variant="secondary" icon={icone(Hourglass)} onClick={() => setJanela('espera')}>{curto ? 'Espera' : 'Lista de espera'}{conta(listaEspera.length)}</Button>
        {([[DoorOpen, 'Salas', () => router.push(comDemo('/salas'))], [Ban, 'Bloquear', abrirBloqueio]] as const).map(([i, nome, ir]) => curto
          ? <IconButton key={nome} icon={i} variant="outline" size={34} onClick={ir} aria-label={nome} title={nome} />
          : <Button key={nome} variant="secondary" icon={i} onClick={ir}>{nome}</Button>)}
      </div>

      {erroCarga && (
        <div role="alert" className="ag-erro"><span>A agenda não carregou. Confira a internet e tente de novo.</span><Button variant="secondary" size="sm" onClick={() => carregarDados(medico, veTodos)}>Tentar de novo</Button></div>
      )}

      <div className="ag-corpo-pagina">
        {carregando || !agora ? <div className="c360-skel" role="status" aria-label="Carregando agenda" style={{ flex: 1, borderRadius: 16 }} />
          : visao === 'mes' ? <Mes mes={mes} ags={visiveis} agora={agora} selecionado={selId} onDia={d => { irPara(d); setVisao('dia') }} onAbrir={abrir} />
          : <Grade dias={colunas} visao={visao} ags={visiveis} bloqueios={bloqueios.filter(b => !b.medico_id || !filtros.profsOff.includes(b.medico_id))} riscos={riscos} profs={profsVisiveis} agora={agora} selecionado={selId}
              aniversariantes={d => pacientes.filter(p => ehAniversario(p.data_nascimento, d)).map(p => p.nome)} onDia={d => { irPara(d); if (!celular) setVisao('dia') }} onNovo={abrirForm} onAbrir={abrir} onRemoverBloqueio={removerBloqueio} />}
        {comLateral && (
          <aside className="ag-lateral" aria-label={sel ? 'Consulta' : 'Calendário e filtros'}>
            {sel ? (
              <Card style={{ display: 'grid', gap: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', margin: '-4px -6px -8px 0' }}><h2 className="ag-h2" style={{ flex: 1 }}>{TIPOS[chaveTipo(sel)].label}</h2><IconButton icon={X} size={32} onClick={() => setSelId(null)} aria-label="Fechar consulta" /></div>
                {detalhe}{legenda}
              </Card>
            ) : agora && <ColunaDeApoio calendario={calendario} filtros={painelFiltros} />}
          </aside>
        )}
      </div>

      {!comLateral && sel && !aberto && !janela && <Drawer titulo={TIPOS[chaveTipo(sel)].label} onClose={() => setSelId(null)} largura={400}>{detalhe}</Drawer>}
      {janela === 'filtros' && !comLateral && <Drawer titulo="Calendário e filtros" onClose={fechar} largura={380}>{calendario}<div style={{ height: 1, background: 'var(--linha)', margin: '16px 0' }} />{painelFiltros}</Drawer>}
      {janela === 'pedidos' && <PedidosOnline pedidos={pedidos} variosProfissionais={profs.length > 1} respondendo={ocupado} onResponder={responderPedido} onClose={fechar} />}
      {janela === 'confirmar' && (
        <Drawer titulo="Confirmar presença" onClose={fechar} largura={460}>
          <CardConfirmacoesPendentes itens={aConfirmar} riscos={riscos} confirmando={ocupado} onConfirmar={a => mudarStatus(a, 'confirmado')} onMensagens={() => router.push(comDemo('/chat'))} onAbrir={a => { irPara(new Date(a.data_hora)); abrir(a) }} />
        </Drawer>
      )}
      {janela === 'espera' && <GavetaEspera itens={listaEspera} aviso={avisoEspera} onEncaixar={w => encaixar(w)} onRemover={removerEspera} onClose={fechar}
        onAdicionar={() => { setFormEspera({ ...FORM_ESPERA_VAZIO, medico_id: medicosClinica[0]?.id || '' }); setJanela('nova-espera') }} />}
      {janela === 'nova-espera' && <AdicionarEspera f={formEspera} setF={setFormEspera} pacientes={pacientes} profs={profs} salvando={salvando} onSalvar={salvarEspera} onClose={() => setJanela('espera')} />}
      {janela === 'bloqueio' && <Bloquear f={formBloqueio} setF={setFormBloqueio} profissionais={medicosClinica} salvando={salvando} onSalvar={salvarBloqueio} onClose={fechar} />}
      {vaga && !aberto && !janela && <HorarioLiberado ag={vaga.ag} sugestoes={vaga.sugestoes} profissional={profs.length > 1 ? nomeProf(vaga.ag.medico_id) : ''} oferecendo={ocupado} onOferecer={w => oferecer(w, vaga.ag)} onEncaixar={w => encaixar(w, vaga.ag)} onClose={() => setVaga(null)} />}
      {aberto && (
        <Agendar editando={!!aberto.ag} teleconsulta={aberto.tele} form={form} setForm={setForm} pacientes={pacientes} profissionais={medicosClinica} profissionalFixo={veTodos ? null : medico?.nome || ''} procedimentos={procedimentos} plano={plano}
          salvando={salvando} salaLink={sala.link} criandoSala={criandoSala} onCriarSala={criarSala} onRemoverSala={removerSala} onCopiarSala={() => copiar(sala.link, 'Link copiado')} onEnviarSala={enviarSala} onSalvar={salvar} onClose={() => { if (sala.id) removerSala(); setAberto(null) }} />
      )}
    </div>
  )
}

const CSS_PAGINA = `
.ag-pagina { height: 100%; box-sizing: border-box; padding: 16px 20px 20px 24px; display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.ag-barra { display: flex; align-items: center; gap: 8px; flex: none; min-width: 0; } .ag-barra .vao { flex: 1; } .ag-barra button { flex: none; }
.ag-conta { color: var(--texto-3); font-weight: 400; font-variant-numeric: tabular-nums; }
.ag-corpo-pagina { flex: 1; min-height: 0; min-width: 0; display: flex; gap: 16px; } .ag-lateral { width: 312px; flex: none; overflow-y: auto; display: flex; flex-direction: column; gap: 16px; }
.ag-lateral > * { flex: none; }
.ag-erro { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px 16px; border: 1px solid var(--border-default); border-radius: 12px; background: #fff; } .ag-erro span { flex: 1 1 220px; }
.ag-legenda { border-top: 1px solid var(--linha); padding-top: 16px; display: grid; gap: 8px; color: var(--texto-2); } .ag-legenda .ag-rotulo { padding: 0; } .ag-legenda > div { display: flex; align-items: center; gap: 10px; } .ag-legenda i { width: 10px; height: 10px; border-radius: 3px; }
@media (max-width: 1239px) { .ag-barra { flex-wrap: wrap; } }
@media (max-width: 767px) {
  .ag-pagina { padding: 12px 16px; gap: 10px; min-height: 100%; height: auto; }
  .ag-barra { flex-wrap: nowrap; overflow-x: auto; margin: 0 -16px; padding: 2px 16px; scrollbar-width: none; } .ag-barra::-webkit-scrollbar { display: none; } .ag-barra .vao { display: none; } .ag-barra button { min-height: 40px; }
  .ag-corpo-pagina { min-height: 440px; height: calc(100dvh - 380px); flex: none; }
}
@media (prefers-reduced-motion: reduce) { .ag-pagina * { transition: none !important; } }
`

export default function Agenda() {
  return (
    <Suspense fallback={<div className="c360-pagina"><div className="c360-skel" role="status" aria-label="Carregando agenda" style={{ height: 520, borderRadius: 16 }} /></div>}>
      <AgendaContent />
    </Suspense>
  )
}
