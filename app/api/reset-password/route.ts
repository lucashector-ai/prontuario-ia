import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { supabaseServidor as db } from '@/lib/servidor'
import { lerLinkSenha } from '@/lib/token'
import { contasDoEmail, marcaDasContas } from '@/lib/recuperar-senha'

const VENCIDO = 'Este link já foi usado ou venceu. Peça um novo.'

/** Troca a senha pelo link do e-mail. O link vale 1 hora e deixa de valer quando a senha muda. */
export async function POST(req: NextRequest) {
  const { token, senha } = await req.json().catch(() => ({}))
  const pedido = await lerLinkSenha(token)
  if (!pedido) return NextResponse.json({ error: VENCIDO }, { status: 400 })
  if (typeof senha !== 'string' || senha.length < 8 || !/[A-Z]/.test(senha) || !/[a-z]/.test(senha) || !/[0-9]/.test(senha)) {
    return NextResponse.json({ error: 'Use 8 ou mais caracteres, com letra maiúscula, minúscula e número.' }, { status: 400 })
  }
  const { tabela, contas } = await contasDoEmail(pedido.email)
  if (!contas.length || await marcaDasContas(contas) !== pedido.marca) return NextResponse.json({ error: VENCIDO }, { status: 400 })

  const senha_hash = await bcrypt.hash(senha, 10)
  const novo = tabela === 'medicos' ? { senha_hash, senha_provisoria: false } : { senha_hash }
  // A primeira conta só muda se a senha ainda for a de quando o link foi conferido: de dois pedidos ao mesmo tempo, um vence
  const [primeira, ...outras] = contas
  const troca = db.from(tabela).update(novo).eq('id', primeira.id)
  const { data: mudou, error } = await (primeira.senha_hash === null ? troca.is('senha_hash', null) : troca.eq('senha_hash', primeira.senha_hash)).select('id')
  if (error) return NextResponse.json({ error: 'Não foi possível salvar a senha. Tente de novo.' }, { status: 500 })
  if (!mudou?.length) return NextResponse.json({ error: VENCIDO }, { status: 400 })
  if (outras.length) {
    const { error: e2 } = await db.from(tabela).update(novo).in('id', outras.map(c => c.id))
    if (e2) return NextResponse.json({ error: 'A senha não mudou em todas as unidades. Peça um novo link e repita.' }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
