import { NextRequest, NextResponse } from 'next/server'
import { createHash, timingSafeEqual } from 'crypto'
import { createClient } from '@supabase/supabase-js'

// Sem ADMIN_TOKEN configurado o painel fica fechado: nenhuma senha padrão no código
function autorizado(token: unknown) {
  const certo = process.env.ADMIN_TOKEN
  if (!certo || typeof token !== 'string') return false
  const a = createHash('sha256').update(token).digest(), b = createHash('sha256').update(certo).digest()
  return timingSafeEqual(a, b)
}

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  const { token, action, medico_id, clinica_id, plano, creditos, pedido_id } = await req.json().catch(() => ({}))
  if (!process.env.ADMIN_TOKEN) return NextResponse.json({ error: 'Painel fechado: falta configurar ADMIN_TOKEN na Vercel.' }, { status: 503 })
  if (!autorizado(token)) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  if (action === 'stats') {
    const [
      { count: totalMedicos },
      { count: totalClinicas },
      { count: totalConsultas },
      { count: totalPacientes },
      { data: clinicasPorPlano },
      { data: ultimosCadastros },
    ] = await Promise.all([
      supabaseAdmin.from('medicos').select('*', { count: 'exact', head: true }),
      supabaseAdmin.from('clinicas').select('*', { count: 'exact', head: true }),
      supabaseAdmin.from('consultas').select('*', { count: 'exact', head: true }),
      supabaseAdmin.from('pacientes').select('*', { count: 'exact', head: true }),
      supabaseAdmin.from('clinicas').select('plano'),
      supabaseAdmin.from('medicos').select('id, nome, email, criado_em, cargo').order('criado_em', { ascending: false }).limit(10),
    ])
    const planoMap: Record<string, number> = {}
    clinicasPorPlano?.forEach((c: any) => { const p = c.plano || 'gratis'; planoMap[p] = (planoMap[p] || 0) + 1 })
    return NextResponse.json({ totalMedicos, totalClinicas, totalConsultas, totalPacientes, planoMap, ultimosCadastros })
  }

  if (action === 'list_clinicas') {
    const { data } = await supabaseAdmin
      .from('clinicas')
      .select('id, nome, plano, criado_em, ativo, email_admin')
      .order('criado_em', { ascending: false })
    const clinicasComStats = await Promise.all((data || []).map(async (cl: any) => {
      const [{ count: medicos }, { count: consultas }] = await Promise.all([
        supabaseAdmin.from('medicos').select('*', { count: 'exact', head: true }).eq('clinica_id', cl.id),
        supabaseAdmin.from('consultas').select('*', { count: 'exact', head: true }).eq('medico_id', cl.id),
      ])
      return { ...cl, medicos, consultas }
    }))
    return NextResponse.json({ clinicas: clinicasComStats })
  }

  if (action === 'list_pedidos') {
    const { data, error } = await supabaseAdmin.from('notificacoes_admin').select('id, titulo, mensagem, lida, criado_em').order('criado_em', { ascending: false }).limit(200)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ pedidos: data || [] })
  }
  if (action === 'pedido_visto') {
    if (!pedido_id) return NextResponse.json({ error: 'pedido_id obrigatório' }, { status: 400 })
    const { error } = await supabaseAdmin.from('notificacoes_admin').update({ lida: true }).eq('id', pedido_id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  if (action === 'list_medicos') {
    const { data } = await supabaseAdmin
      .from('medicos')
      .select('id, nome, email, crm, especialidade, cargo, ativo, criado_em, clinica_id')
      .order('criado_em', { ascending: false })
    return NextResponse.json({ medicos: data || [] })
  }

  if (action === 'delete_medico') {
    if (!medico_id) return NextResponse.json({ error: 'medico_id obrigatório' }, { status: 400 })
    await Promise.all([
      supabaseAdmin.from('consultas').delete().eq('medico_id', medico_id),
      supabaseAdmin.from('pacientes').delete().eq('medico_id', medico_id),
      supabaseAdmin.from('agendamentos').delete().eq('medico_id', medico_id),
    ])
    await supabaseAdmin.from('medicos').delete().eq('id', medico_id)
    return NextResponse.json({ ok: true })
  }

  if (action === 'delete_clinica') {
    if (!clinica_id) return NextResponse.json({ error: 'clinica_id obrigatório' }, { status: 400 })
    const { data: medicos } = await supabaseAdmin.from('medicos').select('id').eq('clinica_id', clinica_id)
    for (const m of medicos || []) {
      await Promise.all([
        supabaseAdmin.from('consultas').delete().eq('medico_id', m.id),
        supabaseAdmin.from('pacientes').delete().eq('medico_id', m.id),
        supabaseAdmin.from('agendamentos').delete().eq('medico_id', m.id),
      ])
      await supabaseAdmin.from('medicos').delete().eq('id', m.id)
    }
    await supabaseAdmin.from('clinicas').delete().eq('id', clinica_id)
    return NextResponse.json({ ok: true })
  }

  if (action === 'change_plano') {
    if (!clinica_id || !['', 'gratis', 'solo', 'clinica', 'pro'].includes(plano ?? 'x')) return NextResponse.json({ error: 'clinica_id e plano válido obrigatórios' }, { status: 400 })
    await supabaseAdmin.from('clinicas').update({ plano: plano || null }).eq('id', clinica_id)
    return NextResponse.json({ ok: true })
  }

  // Pacote de créditos de IA (compra ou cortesia), válido por 60 dias
  if (action === 'add_creditos') {
    const n = Number(creditos)
    if (!clinica_id || !(n > 0) || n > 100000) return NextResponse.json({ error: 'clinica_id e créditos (> 0) obrigatórios' }, { status: 400 })
    const { error } = await supabaseAdmin.from('creditos_pacotes').insert({ clinica_chave: clinica_id, creditos: n, origem: 'compra', observacao: 'Liberado pelo superadmin' })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  if (action === 'toggle_ativo') {
    if (!clinica_id) return NextResponse.json({ error: 'clinica_id obrigatório' }, { status: 400 })
    const { data } = await supabaseAdmin.from('clinicas').select('ativo').eq('id', clinica_id).single()
    await supabaseAdmin.from('clinicas').update({ ativo: !(data as any)?.ativo }).eq('id', clinica_id)
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Ação desconhecida' }, { status: 400 })
}
