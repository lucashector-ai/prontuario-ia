/** Procura no catálogo da Memed os remédios ditos na consulta. Só leitura: nada do paciente sai daqui. */
import { NextRequest, NextResponse } from 'next/server'
import { contextoDaRequisicao, podeEmitir, proibido } from '@/lib/acesso'
import { foraDoEscopo } from '@/lib/escopo'
import { log } from '@/lib/logger'
import { supabaseServidor as db } from '@/lib/servidor'
import { buscas, opcoesDoCatalogo, type OpcaoMemed } from '@/lib/memed/catalogo'

export const dynamic = 'force-dynamic'
const API = process.env.MEMED_API_URL || 'https://integrations.api.memed.com.br/v1'

/** Com o token do médico: buscando com as chaves da clínica, o código do remédio muda a cada vez e a receita não aceita. */
async function procurar(q: string, token: string): Promise<any[]> {
  const p = new URLSearchParams({ 'filter[q]': q, 'filter[categoria]': 'industrializados', 'filter[limit]': '50', token })
  const r = await fetch(`${API}/apresentacoes?${p}`, { headers: { Accept: 'application/vnd.api+json' }, cache: 'no-store', signal: AbortSignal.timeout(5000) })
  if (!r.ok) throw new Error('catálogo ' + r.status)
  return (await r.json())?.data || []
}

export async function POST(req: NextRequest) {
  const negado = await foraDoEscopo(req)
  if (negado) return negado
  const { medico_id, nomes } = await req.json().catch(() => ({}))
  const ctx = await contextoDaRequisicao(req)
  if (!ctx || !(await podeEmitir(ctx, medico_id))) return proibido('Só o próprio médico pode receitar no nome dele.')
  // Guardado por /api/memed/prescritor, que a tela chama antes
  const { data: guardado } = await db.from('memed_tokens').select('memed_token').eq('medico_id', medico_id).maybeSingle()
  const token = guardado?.memed_token
  if (!token) return NextResponse.json({ opcoes: {} })

  const lista = Array.from(new Set((Array.isArray(nomes) ? nomes : []).filter((n): n is string => typeof n === 'string' && !!n.trim() && n.length <= 500))).slice(0, 20)   // a tela procura pelo nome inteiro: não cortar
  const opcoes: Record<string, OpcaoMemed[]> = {}
  await Promise.all(lista.map(async nome => {
    try {
      for (const q of buscas(nome)) {
        const achou = opcoesDoCatalogo(nome, await procurar(q, token))
        if (achou.length) { opcoes[nome] = achou; return }
      }
    } catch (e: any) { log.warn('[memed/catalogo] busca falhou:', e?.message) }   // sem opção, o remédio vai como texto
  }))
  return NextResponse.json({ opcoes })
}
