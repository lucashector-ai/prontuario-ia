import { NextRequest, NextResponse } from 'next/server'
import { foraDoEscopo } from '@/lib/escopo'
import { contextoDaRequisicao } from '@/lib/acesso'
import { supabase } from '@/lib/supabase'

export async function POST(req: NextRequest) {
  const negado = await foraDoEscopo(req, { exige: true })
  if (negado) return negado
  try {
    const { telefone, texto, medico_id } = await req.json()

    // Conta da clínica (sem médico próprio): usa o número conectado por um médico da clínica
    const ctx = await contextoDaRequisicao(req)
    const { data: meds } = ctx?.tipo === 'clinica' && ctx.clinica_id
      ? await supabase.from('medicos').select('id').eq('clinica_id', ctx.clinica_id) : { data: null }
    const remetentes = [medico_id, ...(meds || []).map((m: any) => m.id)]

    // Busca token e phone_id do medico no banco
    const { data: config } = await supabase
      .from('whatsapp_config')
      .select('access_token, phone_number_id')
      .in('medico_id', remetentes)
      .eq('ativo', true)
      .limit(1)
      .maybeSingle()

    const token = config?.access_token || process.env.WHATSAPP_TOKEN
    const phoneId = config?.phone_number_id || process.env.WHATSAPP_PHONE_ID

    if (!token || !phoneId) {
      return NextResponse.json({ error: 'WhatsApp nao configurado para este medico' }, { status: 400 })
    }

    const r = await fetch('https://graph.facebook.com/v20.0/' + phoneId + '/messages', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: telefone, type: 'text', text: { body: texto } })
    })
    const data = await r.json()
    return NextResponse.json(data)
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
