/**
 * Barreira das rotas /api que usam a chave de servidor (ela ignora o RLS).
 *
 *   const negado = await foraDoEscopo(req)          // confere os ids da URL e do corpo
 *   if (negado) return negado
 *
 * Todo id conhecido que vier na chamada (clínica, médico, paciente, agendamento, consulta,
 * conversa…) precisa ser da clínica da sessão. SÓ de servidor.
 */
import { NextRequest, NextResponse } from 'next/server'
import { alcancaMedico, alcancaPaciente, contextoDaRequisicao, naoAutenticado, proibido, type Contexto } from '@/lib/acesso'
import { supabaseServidor as db } from '@/lib/servidor'

/** Campo da chamada → tabela (e coluna) da linha que precisa ser da clínica. */
const LINHAS: Record<string, [tabela: string, coluna?: string]> = {
  agendamento_id: ['agendamentos'], agendamentoId: ['agendamentos'],
  consulta_id: ['consultas'],
  conversa_id: ['whatsapp_conversas'],
  campanha_id: ['campanhas_reativacao'],
  item_id: ['lista_espera'],
  sala_id: ['teleconsultas', 'sala_id'],
}
const CLINICA = ['clinica_id', 'clinicaId']
const MEDICO = ['medico_id', 'medicoId', 'profissional_id']
const PACIENTE = ['paciente_id', 'pacienteId']
const CONHECIDOS = [...CLINICA, ...MEDICO, 'medico_ids', ...PACIENTE, ...Object.keys(LINHAS)]

export type OpcoesEscopo = {
  /** Tabela do campo `id` da chamada. */
  id?: string
  /** Ids que vêm do caminho da rota: { paciente_id: params.id }. */
  extra?: Record<string, unknown>
  /** Recusa a chamada que não disser de quem são os dados (evita listar tudo). */
  exige?: boolean
  /** Campos que não são conferidos (ex.: paciente já excluído, na auditoria). */
  ignora?: string[]
  /** Só o gestor da clínica. */
  gestor?: boolean
  /** Aceita a chamada interna dos crons (Authorization: Bearer CRON_SECRET). */
  cron?: boolean
}

/** A linha é da clínica? Vale a mesma regra do RLS: pela clínica, pelo médico ou pelo paciente. */
export async function linhaNoEscopo(ctx: Contexto, tabela: string, id: unknown, coluna = 'id'): Promise<boolean> {
  if (typeof id !== 'string' || !id) return false
  const { data } = await db.from(tabela).select('*').eq(coluna, id).limit(1).maybeSingle()
  if (!data) return false
  const l = data as Record<string, any>
  if (ctx.clinica_id && l.clinica_id === ctx.clinica_id) return true
  return (await alcancaMedico(ctx, l.medico_id ?? l.profissional_id)) || (await alcancaPaciente(ctx, l.paciente_id))
}

async function confere(ctx: Contexto, dados: Record<string, unknown>, o: OpcoesEscopo): Promise<boolean> {
  const provas: Promise<boolean>[] = []
  for (const campo of [...CONHECIDOS, ...(o.id ? ['id'] : [])]) {
    const v = dados[campo]
    if (v === undefined || v === null || v === '' || o.ignora?.includes(campo)) continue
    if (typeof v !== 'string' && campo !== 'medico_ids') return false
    if (CLINICA.includes(campo)) { if (v !== ctx.clinica_id) return false }
    else if (MEDICO.includes(campo)) provas.push(alcancaMedico(ctx, v))
    else if (campo === 'medico_ids') {
      const ids = Array.isArray(v) ? v : String(v).split(',').map(s => s.trim()).filter(Boolean)
      ids.forEach(id => provas.push(alcancaMedico(ctx, id)))
    }
    else if (PACIENTE.includes(campo)) provas.push(alcancaPaciente(ctx, v))
    else { const [tabela, coluna] = campo === 'id' ? [o.id!] : LINHAS[campo]; provas.push(linhaNoEscopo(ctx, tabela, v, coluna)) }
  }
  return (await Promise.all(provas)).every(Boolean)
}

/** Resposta de recusa (401, 403 ou 400), ou null quando a chamada pode seguir. */
export async function foraDoEscopo(req: NextRequest, o: OpcoesEscopo = {}): Promise<NextResponse | null> {
  if (o.cron && process.env.CRON_SECRET && req.headers.get('authorization') === `Bearer ${process.env.CRON_SECRET}`) return null
  const ctx = await contextoDaRequisicao(req)
  if (!ctx) return naoAutenticado()
  if (o.gestor && !ctx.gestor) return proibido()

  const url: Record<string, unknown> = {}
  for (const campo of [...CONHECIDOS, 'id']) url[campo] = req.nextUrl.searchParams.get(campo)
  let corpo: Record<string, unknown> = {}
  if (!['GET', 'HEAD', 'DELETE'].includes(req.method)) {
    const lido = await req.clone().json().catch(() => ({}))
    if (Array.isArray(lido)) return proibido()
    if (lido && typeof lido === 'object') corpo = lido
  }
  const fontes = [url, corpo, o.extra || {}]
  if (o.exige && !fontes.some(f => [...CONHECIDOS, ...(o.id ? ['id'] : [])].some(c => f[c]))) {
    return NextResponse.json({ error: 'Informe de quem são os dados.' }, { status: 400 })
  }
  for (const f of fontes) if (!(await confere(ctx, f, o))) return proibido()
  return null
}
