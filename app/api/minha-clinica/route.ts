import { NextRequest, NextResponse } from 'next/server'
import { supabaseServidor as db } from '@/lib/servidor'
import { contextoDaRequisicao, naoAutenticado, proibido } from '@/lib/acesso'

/** Cadastro da clínica que quem administra pode mudar. Plano, situação e unidade ficam de fora: só pelo painel geral. */
const TEXTOS = { nome: 160, endereco: 300, telefone: 40, site: 200, horarios: 300, descricao: 2000 } as const
const LOGO_MAX = 3_000_000   // a imagem vai em texto; perto do limite de uma requisição na Vercel

/** PATCH /api/minha-clinica { nome?, endereco?, telefone?, site?, horarios?, descricao?, logo_url?, prontuario_compartilhado? } */
export async function PATCH(req: NextRequest) {
  const ctx = await contextoDaRequisicao(req)
  if (!ctx) return naoAutenticado()
  if (!ctx.gestor || !ctx.clinica_id) return proibido('Só quem administra a clínica muda estes dados')
  const corpo = await req.json().catch(() => ({}))
  const campos: Record<string, any> = {}
  for (const [k, max] of Object.entries(TEXTOS)) {
    if (corpo[k] === undefined) continue
    const v = String(corpo[k] ?? '').trim()
    if (v.length > max) return NextResponse.json({ error: 'Um dos textos passou do tamanho. Escreva de forma mais curta.' }, { status: 400 })
    if (k === 'nome' && !v) return NextResponse.json({ error: 'Escreva o nome da clínica.' }, { status: 400 })
    campos[k] = v || null
  }
  if (corpo.logo_url !== undefined) {
    const v = corpo.logo_url === null ? null : String(corpo.logo_url)
    if (v !== null && (!/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(v) || v.length > LOGO_MAX)) {
      return NextResponse.json({ error: 'Use uma imagem PNG ou JPG de até 2 MB.' }, { status: 400 })
    }
    campos.logo_url = v
  }
  if (typeof corpo.prontuario_compartilhado === 'boolean') campos.prontuario_compartilhado = corpo.prontuario_compartilhado
  if (!Object.keys(campos).length) return NextResponse.json({ error: 'Nada para salvar.' }, { status: 400 })
  const { error } = await db.from('clinicas').update(campos).eq('id', ctx.clinica_id)
  if (error) return NextResponse.json({ error: 'Não foi possível salvar. Tente de novo.' }, { status: 500 })
  return NextResponse.json({ ok: true, clinica: campos })
}
