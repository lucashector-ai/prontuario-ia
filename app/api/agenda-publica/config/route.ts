import { NextRequest, NextResponse } from 'next/server'
import { supabaseServidor as db } from '@/lib/servidor'
import { log } from '@/lib/logger'
import { alcancaMedico, contextoDaRequisicao, naoAutenticado, proibido } from '@/lib/acesso'
import { validarFormatoSlug } from '@/lib/agenda-publica/slug'
import { parseConfig } from '@/lib/agenda-publica/slots'

/**
 * Agenda online de um profissional: endereço, se está aberta e os horários.
 *   PATCH { medico_id, slug_publico, agenda_publica_ativa, agenda_publica_config }
 * Cada profissional mexe na própria; quem administra a clínica, na de qualquer um da equipe.
 */
export async function PATCH(req: NextRequest) {
  const ctx = await contextoDaRequisicao(req)
  if (!ctx) return naoAutenticado()
  const b = await req.json().catch(() => ({}))
  const propria = !!ctx.medico_id && b.medico_id === ctx.medico_id
  if (ctx.tipo === 'atendente' || !(propria || (ctx.gestor && await alcancaMedico(ctx, b.medico_id)))) return proibido()

  const slug = String(b.slug_publico || '')
  const formato = validarFormatoSlug(slug)
  if (!formato.valido) return NextResponse.json({ error: formato.erro || 'Este endereço não é válido.' }, { status: 400 })

  const campos = { slug_publico: slug, agenda_publica_ativa: b.agenda_publica_ativa === true, agenda_publica_config: parseConfig(b.agenda_publica_config) }
  const { data, error } = await db.from('medicos').update(campos).eq('id', b.medico_id).select('id').maybeSingle()
  if (error?.code === '23505') return NextResponse.json({ error: 'Este endereço já é de outra página. Escolha outro.' }, { status: 409 })
  if (error || !data) {
    if (error) log.error('[agenda-publica/config]', error.message)
    return NextResponse.json({ error: 'Não foi possível salvar. Tente de novo.' }, { status: 500 })
  }
  return NextResponse.json({ ok: true, ...campos })
}
