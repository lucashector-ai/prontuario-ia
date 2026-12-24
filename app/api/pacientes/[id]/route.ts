import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { foraDoEscopo } from '@/lib/escopo'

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
    const { id: _id, ...body } = await req.json()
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
  const { error } = await supabase.from('pacientes').delete().eq('id', params.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
