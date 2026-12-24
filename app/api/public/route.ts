import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import crypto from 'crypto'
import { alcancaMedico, contextoDaRequisicao, naoAutenticado, proibido } from '@/lib/acesso'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

// Valida API key e retorna medico_id
async function validarApiKey(key: string) {
  const { data } = await supabase
    .from('medicos')
    .select('id, nome, clinica_id')
    .eq('api_key', key)
    .eq('ativo', true)
    .single()
  return data
}

// GET /api/public?key=xxx&recurso=pacientes
export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get('key')
  const recurso = req.nextUrl.searchParams.get('recurso')

  if (!key) return NextResponse.json({ error: 'API key obrigatória' }, { status: 401 })

  const medico = await validarApiKey(key)
  if (!medico) return NextResponse.json({ error: 'API key inválida' }, { status: 401 })

  if (recurso === 'pacientes') {
    const { data } = await supabase
      .from('pacientes')
      .select('id, nome, telefone, email, data_nascimento, sexo, criado_em')
      .eq('medico_id', medico.id)
      .order('criado_em', { ascending: false })
      .limit(100)
    return NextResponse.json({ ok: true, pacientes: data })
  }

  if (recurso === 'agendamentos') {
    const { data } = await supabase
      .from('agendamentos')
      .select('id, data_hora, tipo, status, motivo, pacientes(nome, telefone)')
      .eq('medico_id', medico.id)
      .gte('data_hora', new Date().toISOString())
      .order('data_hora')
      .limit(50)
    return NextResponse.json({ ok: true, agendamentos: data })
  }

  if (recurso === 'consultas') {
    const { data } = await supabase
      .from('consultas')
      .select('id, criado_em, diagnostico_principal, cids, pacientes(nome)')
      .eq('medico_id', medico.id)
      .order('criado_em', { ascending: false })
      .limit(50)
    return NextResponse.json({ ok: true, consultas: data })
  }

  return NextResponse.json({ 
    ok: true, 
    medico: { id: medico.id, nome: medico.nome },
    recursos: ['pacientes', 'agendamentos', 'consultas'],
    uso: '?key=SUA_KEY&recurso=pacientes'
  })
}

// POST /api/public: o médico (ou a conta da clínica dele) gera a própria chave de integração.
// O middleware deixa esta rota aberta por causa do GET com chave, então a sessão é conferida aqui.
export async function POST(req: NextRequest) {
  const ctx = await contextoDaRequisicao(req)
  if (!ctx) return naoAutenticado()
  const { medico_id } = await req.json().catch(() => ({}))
  if (!medico_id) return NextResponse.json({ error: 'medico_id obrigatório' }, { status: 400 })
  const pode = ctx.tipo === 'medico' ? ctx.medico_id === medico_id : ctx.tipo === 'clinica' && (await alcancaMedico(ctx, medico_id))
  if (!pode) return proibido()

  const apiKey = 'mk_' + crypto.randomBytes(24).toString('hex')
  const { error } = await supabase.from('medicos').update({ api_key: apiKey }).eq('id', medico_id)
  if (error) return NextResponse.json({ error: 'Não foi possível gerar a chave.' }, { status: 500 })
  return NextResponse.json({ ok: true, api_key: apiKey })
}
