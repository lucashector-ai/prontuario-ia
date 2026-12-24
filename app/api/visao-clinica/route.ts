import { NextRequest, NextResponse } from 'next/server'
import { log } from '@/lib/logger'
import { contextoDaRequisicao, naoAutenticado, proibido } from '@/lib/acesso'
import { visaoDaClinica } from '@/lib/visao-clinica-servidor'

export const dynamic = 'force-dynamic'

/** GET → números do dia e do mês da clínica da sessão. Só para quem administra. */
export async function GET(req: NextRequest) {
  const ctx = await contextoDaRequisicao(req)
  if (!ctx) return naoAutenticado()
  if (!ctx.gestor || !ctx.clinica_id) return proibido('A visão da clínica é de quem administra.')
  try {
    return NextResponse.json(await visaoDaClinica(ctx.clinica_id), { headers: { 'Cache-Control': 'no-store' } })
  } catch (e: any) {
    log.error('[visao-clinica]', e?.message || e)
    return NextResponse.json({ error: 'Os números da clínica não carregaram. Tente de novo.' }, { status: 500 })
  }
}
