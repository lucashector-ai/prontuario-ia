import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import bcrypt from 'bcryptjs'
import { sessaoDaRequisicao } from '@/lib/sessao-servidor'

export async function POST(req: NextRequest) {
  try {
    const { medico_id, senha_atual, senha_nova } = await req.json()
    const sessao = await sessaoDaRequisicao(req)
    if (!sessao || sessao.medico_id !== medico_id) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 })
    if (typeof senha_atual !== 'string' || typeof senha_nova !== 'string' || senha_nova.length < 8 || !/[A-Z]/.test(senha_nova) || !/[a-z]/.test(senha_nova) || !/[0-9]/.test(senha_nova)) {
      return NextResponse.json({ error: 'Use 8 ou mais caracteres, com letra maiúscula, minúscula e número.' }, { status: 400 })
    }
    const { data: medico } = await supabase.from('medicos').select('senha_hash').eq('id', medico_id).single()
    if (!medico) return NextResponse.json({ error: 'Médico não encontrado' }, { status: 404 })
    const ok = !!medico.senha_hash && await bcrypt.compare(senha_atual, medico.senha_hash)
    if (!ok) return NextResponse.json({ error: 'Senha atual incorreta' }, { status: 401 })
    const hash = await bcrypt.hash(senha_nova, 10)
    const { error } = await supabase.from('medicos').update({ senha_hash: hash }).eq('id', medico_id)
    if (error) return NextResponse.json({ error: 'Não foi possível salvar a senha. Tente de novo.' }, { status: 500 })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: 'Não foi possível trocar a senha. Tente de novo.' }, { status: 500 })
  }
}
