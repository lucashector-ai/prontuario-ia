import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { foraDoEscopo } from '@/lib/escopo'
import { contextoDaRequisicao, podeExcluirPaciente, proibido, SO_GESTOR_EXCLUI } from '@/lib/acesso'

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const negado = await foraDoEscopo(req, { extra: { paciente_id: params.id } })
  if (negado) return negado
  const { data, error } = await supabase.from('pacientes').select('*').eq('id', params.id).single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ paciente: data })
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const negado = await foraDoEscopo(req, { extra: { paciente_id: params.id } })
  if (negado) return negado
  try {
    // De quem é o paciente não muda por aqui: vazio tiraria o cadastro da clínica
    const { id: _id, clinica_id: _c, medico_id: _m, criado_em: _em, ...body } = await req.json()
    const { data, error } = await supabase.from('pacientes').update(body).eq('id', params.id).select().single()
    if (error) throw error
    return NextResponse.json({ paciente: data })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const negado = await foraDoEscopo(req, { extra: { paciente_id: params.id } })
  if (negado) return negado
  const ctx = await contextoDaRequisicao(req)
  const { data: p } = await supabase.from('pacientes').select('medico_id').eq('id', params.id).maybeSingle()
  if (!ctx || !p || !podeExcluirPaciente(ctx, p as any)) return proibido(SO_GESTOR_EXCLUI)
  const { error } = await supabase.from('pacientes').delete().eq('id', params.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
