import { NextRequest, NextResponse } from 'next/server'
import { supabaseServidor as db } from '@/lib/servidor'
import { sessaoDaRequisicao } from '@/lib/sessao-servidor'

/**
 * Sala de teleconsulta — rota pública (o paciente entra só com o link, sem login).
 * O paciente recebe apenas o necessário (status da sala e o próprio nome);
 * o médico logado da mesma clínica recebe a ficha completa do paciente.
 * Só a clínica encerra e reabre a sala: depois de encerrada, o link do paciente para de funcionar.
 */
const STATUS = new Set(['aguardando', 'em_andamento', 'encerrada'])

async function ehDaClinica(req: NextRequest, medicoId: string | null) {
  const s = await sessaoDaRequisicao(req)
  if (!s || !medicoId) return false
  if (s.medico_id === medicoId || s.sub === medicoId) return true
  if (!s.clinica_id) return false
  const { data } = await db.from('medicos').select('clinica_id').eq('id', medicoId).maybeSingle()
  return data?.clinica_id === s.clinica_id
}

export async function GET(req: NextRequest, { params }: { params: { sala_id: string } }) {
  const { data: sala } = await db.from('teleconsultas')
    .select('id, sala_id, medico_id, paciente_id, agendamento_id, titulo, status, iniciada_em, encerrada_em, duracao_segundos, criado_em')
    .eq('sala_id', params.sala_id).maybeSingle()
  if (!sala) return NextResponse.json({ error: 'Sala não encontrada ou link expirado.' }, { status: 404 })

  const daClinica = await ehDaClinica(req, sala.medico_id)
  if (sala.status === 'encerrada') {
    if (!daClinica) return NextResponse.json({ error: 'Esta consulta já terminou.' }, { status: 410 })
    await db.from('teleconsultas').update({ status: 'aguardando', encerrada_em: null }).eq('sala_id', params.sala_id)
    sala.status = 'aguardando'
  }

  const nada = Promise.resolve({ data: null as any })
  const [{ data: paciente }, { data: medico }, { data: agendamento }] = await Promise.all([
    sala.paciente_id ? db.from('pacientes').select(daClinica ? 'id, nome, cpf, data_nascimento, sexo, email, telefone, endereco' : 'id, nome').eq('id', sala.paciente_id).maybeSingle() : nada,
    sala.medico_id ? db.from('medicos').select('nome').eq('id', sala.medico_id).maybeSingle() : nada,
    sala.agendamento_id ? db.from('agendamentos').select('data_hora').eq('id', sala.agendamento_id).maybeSingle() : nada,
  ])
  return NextResponse.json({ sala, paciente, medico: medico ? { nome: medico.nome } : null, horario: agendamento?.data_hora ?? null })
}

/** Atualiza só o andamento da sala (status e horários). */
export async function PATCH(req: NextRequest, { params }: { params: { sala_id: string } }) {
  const corpo = await req.json().catch(() => ({}))
  const status = String(corpo.status || '')
  if (!STATUS.has(status)) return NextResponse.json({ error: 'Status inválido' }, { status: 400 })
  const { data: sala } = await db.from('teleconsultas').select('medico_id, status').eq('sala_id', params.sala_id).maybeSingle()
  if (!sala) return NextResponse.json({ error: 'Sala não encontrada.' }, { status: 404 })
  // Sem login, o paciente só marca que a conversa começou, e nunca em uma sala já encerrada
  if ((status !== 'em_andamento' || sala.status === 'encerrada') && !(await ehDaClinica(req, sala.medico_id))) {
    return NextResponse.json({ error: 'Só a clínica muda esta sala.' }, { status: 403 })
  }
  const agora = new Date().toISOString()
  const mudanca: Record<string, any> = { status }
  if (status === 'em_andamento') mudanca.iniciada_em = agora
  if (status === 'encerrada') {
    mudanca.encerrada_em = agora
    const d = Number(corpo.duracao_segundos)
    if (Number.isFinite(d) && d >= 0 && d < 24 * 3600) mudanca.duracao_segundos = Math.round(d)
  }
  const { error } = await db.from('teleconsultas').update(mudanca).eq('sala_id', params.sala_id)
  if (error) return NextResponse.json({ error: 'Não foi possível atualizar a sala. Tente de novo.' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
