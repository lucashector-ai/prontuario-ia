import { NextRequest, NextResponse } from 'next/server'
import { alcancaMedico, contextoDaRequisicao, naoAutenticado, proibido } from '@/lib/acesso'
import { ehApoio } from '@/lib/cargos'
import { supabaseServidor as db } from '@/lib/servidor'

/** Único texto que esta rota grava. Todo o resto do corpo é ignorado. */
const TEXTOS = ['subjetivo', 'objetivo', 'avaliacao', 'plano', 'receita'] as const
const recusa = (error: string, status: number) => NextResponse.json({ error }, { status })
const JA_ASSINADO = 'Este prontuário já foi assinado e não pode mais ser alterado.'

/** Seções dos modelos que não são SOAP: [{ titulo, conteudo }]. */
function lerSecoes(v: unknown) {
  if (!Array.isArray(v) || v.length > 40) return null
  const lidas = v.map((s: any) => ({ titulo: String(s?.titulo ?? ''), conteudo: String(s?.conteudo ?? '') }))
  return lidas.every(s => s.titulo) ? lidas : null
}

/**
 * Salva a revisão do prontuário e, com `assinar: true`, assina.
 * - Edita: o médico da consulta ou a conta da clínica dele (mesma regra do banco).
 * - Assina: só o médico da consulta. Dono, colega, recepção e enfermagem não assinam.
 * - Assinado não muda mais por aqui (409).
 * - Registro antigo (assinatura nula) segue como antes: dá para corrigir o texto, e não vira rascunho.
 */
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const ctx = await contextoDaRequisicao(req)
    if (!ctx) return naoAutenticado()
    if (ctx.tipo === 'atendente') return proibido()
    const body = await req.json().catch(() => null)
    if (!body || typeof body !== 'object' || Array.isArray(body)) return recusa('Não foi possível ler o que foi enviado.', 400)

    const { data } = await db.from('consultas').select('*').eq('id', params.id).maybeSingle()
    const atual = data as Record<string, any> | null
    if (!atual || !(await alcancaMedico(ctx, atual.medico_id))) return recusa('Consulta não encontrada.', 404)

    const { data: eu } = ctx.medico_id
      ? await db.from('medicos').select('cargo, ativo').eq('id', ctx.medico_id).maybeSingle()
      : { data: null }
    const oMedico = ctx.tipo === 'medico' && atual.medico_id === ctx.medico_id && !!eu && (eu as any).ativo !== false && !ehApoio((eu as any).cargo)
    const assinar = body.assinar === true
    if (assinar && !oMedico) return proibido('Só o médico que atendeu pode assinar este prontuário.')
    if (!oMedico && ctx.tipo !== 'clinica') return proibido('Só o médico que atendeu pode alterar este prontuário.')
    if (atual.assinatura === 'assinado') return recusa(JA_ASSINADO, 409)
    if (assinar && atual.assinatura !== 'rascunho') return recusa('Este prontuário é anterior à assinatura e já conta como finalizado.', 409)

    const mudancas: Record<string, any> = {}
    for (const c of TEXTOS) {
      if (body[c] === undefined) continue
      if (body[c] !== null && typeof body[c] !== 'string') return recusa('O texto do prontuário veio em um formato inválido.', 400)
      mudancas[c] = body[c]
    }
    if (body.secoes !== undefined) {
      const secoes = lerSecoes(body.secoes)
      if (!secoes) return recusa('As seções do prontuário vieram em um formato inválido.', 400)
      mudancas.secoes = secoes
    }
    if (assinar) {
      const final = { ...atual, ...mudancas }
      const temTexto = TEXTOS.some(c => String(final[c] || '').trim()) || (Array.isArray(final.secoes) && final.secoes.some((s: any) => String(s?.conteudo || '').trim()))
      if (!temTexto) return recusa('O prontuário está vazio. Escreva antes de assinar.', 400)
      Object.assign(mudancas, { assinatura: 'assinado', assinado_em: new Date().toISOString(), assinado_por: ctx.medico_id })
    }
    if (!Object.keys(mudancas).length) return recusa('Nada para salvar.', 400)

    // Confere o estado também no update: se outra aba assinou no meio do caminho, nada é gravado
    const gravar = () => {
      const q = db.from('consultas').update(mudancas).eq('id', params.id)
      return (atual.assinatura === 'rascunho' ? q.eq('assinatura', 'rascunho') : q.is('assinatura', null)).select('id, assinatura, assinado_em, assinado_por')
    }
    let r = await gravar()
    if (r.error?.code === 'PGRST204' && 'secoes' in mudancas && /'secoes' column/.test(r.error.message)) { delete mudancas.secoes; r = await gravar() }
    if (r.error) throw r.error
    if (!r.data?.length) return recusa(JA_ASSINADO, 409)
    return NextResponse.json({ ok: true, consulta: r.data[0] })
  } catch (error: any) {
    return recusa(error.message || 'Não foi possível salvar o prontuário.', 500)
  }
}
