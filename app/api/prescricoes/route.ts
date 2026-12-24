import { NextRequest, NextResponse } from 'next/server'
import { foraDoEscopo } from '@/lib/escopo'
import { createClient } from '@supabase/supabase-js'
import { contextoDaRequisicao, podeEmitir, proibido, regraDoProntuario } from '@/lib/acesso'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

// POST /api/prescricoes — salva prescrição vinda do callback Memed
export async function POST(req: NextRequest) {
  const negado = await foraDoEscopo(req)
  if (negado) return negado
  try {
    const body = await req.json()
    const { paciente_id, medico_id, clinica_id, dados_memed } = body

    if (!paciente_id || !medico_id) {
      return NextResponse.json({ error: 'paciente_id e medico_id sao obrigatorios' }, { status: 400 })
    }

    // Receita é ato do médico: ele guarda a própria, ou a conta da clínica guarda a que foi feita nela
    const ctx = await contextoDaRequisicao(req)
    if (!ctx || !(await podeEmitir(ctx, medico_id))) return proibido('Só o médico que receitou pode guardar esta receita.')

    // Extrai IDs Memed da prescricao
    // Estrutura: { alterada, prescricao: { id (numerico), prescriptionUuid, documents[], medicamentos[], ... }, reimpressao }
    const presc = dados_memed?.prescricao || dados_memed || {}
    const prescricao_id_memed = presc.prescriptionUuid || (presc.id ? String(presc.id) : null)
    const prescricao_id_numerico = presc.id ? String(presc.id) : null
    
    const pdf_url = presc.url_pdf || presc.pdf_url || null

    // Reimprimir a mesma receita na Memed avisa de novo: atualiza a linha em vez de repetir na ficha
    const { data: ja } = prescricao_id_numerico
      ? await supabase.from('prescricoes').select('id').eq('prescricao_id_numerico', prescricao_id_numerico).eq('medico_id', medico_id).eq('paciente_id', paciente_id).limit(1).maybeSingle()
      : { data: null }
    const { data, error } = ja
      ? await supabase.from('prescricoes').update({ dados_memed: dados_memed || null, ...(pdf_url ? { pdf_url } : {}) }).eq('id', (ja as any).id).select().single()
      : await supabase.from('prescricoes').insert({
          paciente_id, medico_id, clinica_id: clinica_id || null, prescricao_id_memed, prescricao_id_numerico, dados_memed: dados_memed || null, pdf_url,
        }).select().single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ prescricao: data })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}

// GET /api/prescricoes?paciente_id=xxx — lista prescrições de um paciente
export async function GET(req: NextRequest) {
  try {
    const pacienteId = req.nextUrl.searchParams.get('paciente_id')
    if (!pacienteId) {
      return NextResponse.json({ error: 'paciente_id é obrigatório' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('prescricoes')
      .select('*, medicos:medico_id(nome, crm, especialidade)')
      .eq('paciente_id', pacienteId)
      .or('excluida.is.null,excluida.eq.false')
      .order('criado_em', { ascending: false })
      .limit(100)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    // Prontuário de quem atendeu: só as prescrições que esta sessão pode ler
    const ctx = await contextoDaRequisicao(req)
    const pode = ctx ? await regraDoProntuario(ctx) : () => false
    return NextResponse.json({ prescricoes: (data || []).filter((p: any) => pode({ medico_id: p.medico_id })) })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
