import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { log } from '@/lib/logger'
import { calcularSlotsDisponiveis, diaSP, horaSP, parseConfig } from '@/lib/agenda-publica/slots'
import { criarEnvio, urlFormularioPublico } from '@/lib/formularios/envios'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { medicoSlug, clinicaSlug, dataHora, nome, telefone, email, motivo, primeiraConsulta } = body

    if (!medicoSlug || !dataHora || !nome || !telefone) {
      return NextResponse.json({ erro: 'Dados incompletos' }, { status: 400 })
    }

    const { data: medico } = await supabase
      .from('medicos')
      .select('id, clinica_id, agenda_publica_ativa, agenda_publica_config')
      .eq('slug_publico', medicoSlug)
      .single()

    if (!medico) return NextResponse.json({ erro: 'Médico não encontrado' }, { status: 404 })
    if (!medico.agenda_publica_ativa) return NextResponse.json({ erro: 'Agenda desativada' }, { status: 403 })

    let clinicaId: string | null = medico.clinica_id || null
    if (clinicaSlug) {
      const { data: clinica } = await supabase
        .from('clinicas')
        .select('id')
        .eq('slug_publico', clinicaSlug)
        .single()
      if (!clinica) return NextResponse.json({ erro: 'Clínica não encontrada' }, { status: 404 })
      if (clinica.id !== medico.clinica_id) {
        return NextResponse.json({ erro: 'Médico não pertence a essa clínica' }, { status: 400 })
      }
      clinicaId = clinica.id
    }

    const config = parseConfig(medico.agenda_publica_config)

    const dataObj = new Date(dataHora)
    if (isNaN(dataObj.getTime())) return NextResponse.json({ erro: 'Horário inválido' }, { status: 400 })
    const hhmm = horaSP(dataObj)
    const slotsDisponiveis = await calcularSlotsDisponiveis(medico.id, diaSP(dataObj), config)
    if (!slotsDisponiveis.includes(hhmm)) {
      return NextResponse.json({ erro: 'Horário não está mais disponível' }, { status: 409 })
    }

    const statusInicial = config.modo_aprovacao === 'automatico' ? 'confirmado' : 'aguardando_confirmacao'

    const { data: solicitacao, error: erroSolicitacao } = await supabase
      .from('agenda_publica_solicitacoes')
      .insert({
        medico_id: medico.id,
        clinica_id: clinicaId,
        nome_paciente: nome,
        telefone,
        email: email || null,
        data_hora: dataObj.toISOString(),
        motivo: motivo || null,
        primeira_consulta: primeiraConsulta !== false,
        status: statusInicial,
      })
      .select()
      .single()

    if (erroSolicitacao) {
      log.error('[agenda-publica/solicitar]', erroSolicitacao.message)
      return NextResponse.json({ erro: 'Não foi possível marcar agora.' }, { status: 500 })
    }

    let agendamentoId: string | null = null
    if (statusInicial === 'confirmado') {
      const observacoes = 'Agendado via link público. Paciente: ' + nome + ', ' + telefone + (email ? ', ' + email : '')

      const { data: agendamento } = await supabase
        .from('agendamentos')
        .insert({
          medico_id: medico.id,
          data_hora: dataObj.toISOString(),
          tipo: 'consulta',
          status: 'agendado',
          motivo: motivo || null,
          duracao: String(config.duracao_consulta_min),
          observacoes,
        })
        .select()
        .single()

      if (agendamento) {
        agendamentoId = agendamento.id
        await supabase
          .from('agenda_publica_solicitacoes')
          .update({ agendamento_id: agendamento.id })
          .eq('id', solicitacao.id)
      }
    }

    const urlFormulario = await formularioDaMarcacao({ templateId: config.formulario_template_id, clinicaId, medicoId: medico.id, agendamentoId, nome, telefone, email })
    return NextResponse.json({ sucesso: true, status: statusInicial, solicitacaoId: solicitacao.id, urlFormulario })
  } catch (e: any) {
    log.error('[agenda-publica/solicitar]', e?.message)
    return NextResponse.json({ erro: 'Não foi possível marcar agora.' }, { status: 500 })
  }
}

/** Formulário escolhido em Configurações, Agenda online. A consulta já está marcada: se algo falhar aqui, segue sem o formulário. */
async function formularioDaMarcacao(p: { templateId?: string | null; clinicaId: string | null; medicoId: string; agendamentoId: string | null; nome: string; telefone: string; email?: string }) {
  if (!p.templateId || !p.clinicaId) return null
  const [{ data: clinica }, { data: modelo }] = await Promise.all([
    supabase.from('clinicas').select('slug_publico').eq('id', p.clinicaId).maybeSingle(),
    supabase.from('formularios_templates').select('id, clinica_id').eq('id', p.templateId).maybeSingle(),
  ])
  if (!clinica?.slug_publico || !modelo || (modelo.clinica_id && modelo.clinica_id !== p.clinicaId)) return null
  const { envio, erro } = await criarEnvio({
    templateId: p.templateId, clinicaId: p.clinicaId, medicoId: p.medicoId, agendamentoId: p.agendamentoId || undefined,
    nomePaciente: p.nome, telefone: p.telefone, email: p.email || undefined, origem: 'agenda_publica',
  })
  if (erro) log.error('[agenda-publica/formulario]', erro)
  return envio ? urlFormularioPublico(clinica.slug_publico, envio.token) : null
}
