import { NextRequest, NextResponse } from 'next/server'
import { supabaseServidor as supabase } from '@/lib/servidor'
import { hojeSP, limitesDoDiaSP } from '@/lib/atendimento/comum'
import { log } from '@/lib/logger'
import { contextoDaRequisicao, medicoDaClinica, naoAutenticado, proibido } from '@/lib/acesso'

const ABERTOS = ['agendado', 'confirmado', 'confirmacao_enviada']

/** Atendeu: o horário de hoje deste paciente com este profissional (o mais perto de agora) vira "realizado". */
async function fecharHorario(medicoId?: string | null, pacienteId?: string | null) {
  if (!medicoId || !pacienteId) return
  try {
    const { de, ate } = limitesDoDiaSP(hojeSP())
    const { data } = await supabase.from('agendamentos').select('id, data_hora').eq('medico_id', medicoId).eq('paciente_id', pacienteId)
      .in('status', ABERTOS).gte('data_hora', de).lte('data_hora', ate)
    const longe = (a: any) => Math.abs(new Date(a.data_hora).getTime() - Date.now())
    const ag = ((data || []) as any[]).sort((a, b) => longe(a) - longe(b))[0]
    if (ag) await supabase.from('agendamentos').update({ status: 'realizado' }).eq('id', ag.id).in('status', ABERTOS)
  } catch (e: any) { log.warn('[consultas] horário não fechou:', e?.message) }
}

/**
 * Salva a consulta com o prontuário gerado pela IA.
 * O corpo traz campos da IA que podem não existir em bancos mais antigos (ex.: `secoes`
 * antes da migration 0014). Se o banco recusar uma coluna desconhecida, ela é retirada
 * e o insert é refeito — o prontuário nunca deixa de ser salvo por isso.
 *
 * Toda consulta nova entra como rascunho. Quem assina é o médico, em PATCH /api/consultas/[id]:
 * o que vier no corpo sobre assinatura é ignorado.
 */
export async function POST(req: NextRequest) {
  try {
    const ctx = await contextoDaRequisicao(req)
    if (!ctx) return naoAutenticado()
    if (ctx.tipo === 'atendente') return proibido()
    const body: Record<string, any> = await req.json()
    // `ditos` (atestado e exames falados) serve só para a tela
    for (const c of ['id', 'criado_em', 'assinado_em', 'assinado_por', 'ditos']) delete body[c]
    body.assinatura = 'rascunho'
    // Médico: da sessão (médico) ou da clínica da sessão; paciente: da mesma clínica
    if (ctx.tipo === 'medico' && !ctx.clinica_id) body.medico_id = ctx.medico_id
    else if (!body.medico_id || !(await medicoDaClinica(body.medico_id, ctx.clinica_id))) {
      if (ctx.tipo === 'medico' && ctx.medico_id) body.medico_id = ctx.medico_id
      else return proibido('Profissional de outra clínica.')
    }
    if (body.paciente_id) {
      const { data: pac } = await supabase.from('pacientes').select('clinica_id, medico_id').eq('id', body.paciente_id).maybeSingle()
      const ok = pac && (ctx.clinica_id ? ((pac as any).clinica_id === ctx.clinica_id || !!(await medicoDaClinica((pac as any).medico_id, ctx.clinica_id))) : (pac as any).medico_id === ctx.medico_id)
      if (!ok) return proibido('Paciente de outra clínica.')
    }
    const removidas: string[] = []
    for (let tentativa = 0; tentativa < 8; tentativa++) {
      const { data, error } = await supabase.from('consultas').insert([body]).select('id').single()
      if (!error) {
        await fecharHorario(body.medico_id, body.paciente_id)
        return NextResponse.json({ id: data.id, ...(removidas.length ? { colunas_ignoradas: removidas } : {}) })
      }
      // PGRST204: "Could not find the 'xyz' column of 'consultas' in the schema cache"
      const coluna = /'([^']+)' column/.exec(error.message || '')?.[1]
      if (error.code === 'PGRST204' && coluna && coluna in body) {
        delete body[coluna]
        removidas.push(coluna)
        continue
      }
      throw error
    }
    throw new Error('Não foi possível salvar a consulta')
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
