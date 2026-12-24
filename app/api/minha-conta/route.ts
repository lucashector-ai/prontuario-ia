import { NextRequest, NextResponse } from 'next/server'
import { contextoDaRequisicao, naoAutenticado, proibido } from '@/lib/acesso'
import { semSessao, sessaoDaRequisicao } from '@/lib/sessao-servidor'
import { supabaseServidor as db } from '@/lib/servidor'
import { log } from '@/lib/logger'

const FALE = 'Fale com o suporte para excluir.'

/**
 * DELETE /api/minha-conta { email }: a própria pessoa exclui a conta e os dados que são dela.
 * Só existe para quem entrou como profissional; o navegador não apaga cadastro nenhum (migration 0036).
 */
export async function DELETE(req: NextRequest) {
  const ctx = await contextoDaRequisicao(req)
  if (!ctx) return naoAutenticado()
  if (ctx.tipo !== 'medico' || !ctx.medico_id) return proibido(`A conta da clínica guarda os dados de toda a equipe. ${FALE}`)
  const id = ctx.medico_id
  // Com mais gente na clínica, os pacientes e as consultas são dela: sair não pode levar o histórico junto
  if (ctx.clinica_id) {
    const outros = await Promise.all([
      db.from('medicos').select('id').eq('clinica_id', ctx.clinica_id).neq('id', id).limit(1),
      db.from('clinica_admins').select('id').eq('clinica_id', ctx.clinica_id).limit(1),
    ])
    if (outros.some(r => r.error || r.data?.length)) return proibido(`Os pacientes e as consultas são da clínica e continuam com ela. ${ctx.gestor ? FALE : 'Peça a quem administra para desativar seu acesso em Equipe.'}`)
  }
  const { email } = await req.json().catch(() => ({}))
  const { data: eu } = await db.from('medicos').select('id, email').eq('id', id).maybeSingle()
  if (!eu) return NextResponse.json({ error: 'Conta não encontrada.' }, { status: 404 })
  if (String(email || '').trim().toLowerCase() !== String((eu as any).email || '').trim().toLowerCase()) {
    return NextResponse.json({ error: 'O e-mail digitado não é o da sua conta. Confira e tente de novo.' }, { status: 400 })
  }

  // Estes registros impedem a exclusão no banco. Confere antes, para não apagar metade e parar
  const presos = await Promise.all([['prescricoes', 'medico_id'], ['comandas', 'profissional_id'], ['comandas', 'fechado_por'], ['formularios_envios', 'medico_id'], ['pre_consultas', 'medico_id']]
    .map(([tabela, coluna]) => db.from(tabela).select('id').eq(coluna, id).limit(1)))
  if (presos.some(r => r.error || r.data?.length)) {
    return NextResponse.json({ error: `Esta conta tem receitas, formulários ou outros registros que precisam ser guardados. ${FALE}` }, { status: 409 })
  }

  for (const [tabela, coluna] of [['consultas', 'medico_id'], ['agendamentos', 'medico_id'], ['pacientes', 'medico_id'], ['medicos', 'id']]) {
    const { error } = await db.from(tabela).delete().eq(coluna, id)
    if (error) {
      log.error('[minha-conta] exclusão parou em ' + tabela, error.message)
      return NextResponse.json({ error: `Não foi possível excluir tudo. ${FALE}` }, { status: 500 })
    }
  }
  return semSessao(NextResponse.json({ ok: true }))
}

/** PATCH /api/minha-conta { onboarding_concluido: true }: a própria pessoa terminou o começo. */
export async function PATCH(req: NextRequest) {
  const [ctx, sessao] = await Promise.all([contextoDaRequisicao(req), sessaoDaRequisicao(req)])
  if (!ctx || !sessao?.sub || ctx.tipo === 'atendente') return naoAutenticado()
  const { onboarding_concluido } = await req.json().catch(() => ({}))
  if (onboarding_concluido !== true) return NextResponse.json({ error: 'Nada para salvar.' }, { status: 400 })
  const { error } = await db.from(ctx.tipo === 'clinica' ? 'clinica_admins' : 'medicos').update({ onboarding_concluido: true }).eq('id', sessao.sub)
  if (error) return NextResponse.json({ error: 'Não foi possível salvar. Tente de novo.' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
