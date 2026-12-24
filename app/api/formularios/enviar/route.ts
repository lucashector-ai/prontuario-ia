import { NextRequest, NextResponse } from 'next/server'
import { foraDoEscopo } from '@/lib/escopo'
import { criarEnvio, urlFormularioPublico } from '@/lib/formularios/envios'
import { supabase } from '@/lib/supabase'

export async function POST(req: NextRequest) {
  const negado = await foraDoEscopo(req)
  if (negado) return negado
  try {
    const body = await req.json()
    const {
      templateId,
      clinicaId,
      medicoId,
      agendamentoId,
      pacienteId,
      nomePaciente,
      telefone,
      email,
      origem,
      diasValidade,
    } = body

    if (!templateId || !clinicaId || !nomePaciente) {
      return NextResponse.json({ erro: 'Dados incompletos' }, { status: 400 })
    }

    // O modelo é da clínica ou do catálogo do sistema
    const { data: modelo } = await supabase.from('formularios_templates').select('clinica_id').eq('id', templateId).maybeSingle()
    if (!modelo || (modelo.clinica_id && modelo.clinica_id !== clinicaId)) return NextResponse.json({ erro: 'Formulário não encontrado' }, { status: 404 })

    const { data: clinica } = await supabase
      .from('clinicas')
      .select('slug_publico')
      .eq('id', clinicaId)
      .single()

    if (!clinica?.slug_publico) {
      return NextResponse.json({ erro: 'Clínica sem slug público configurado' }, { status: 400 })
    }

    const { envio, erro } = await criarEnvio({
      templateId,
      clinicaId,
      medicoId,
      agendamentoId,
      pacienteId,
      nomePaciente,
      telefone,
      email,
      origem,
      diasValidade,
    })

    if (erro || !envio) {
      return NextResponse.json({ erro: erro || 'Erro ao criar envio' }, { status: 500 })
    }

    const url = urlFormularioPublico(clinica.slug_publico, envio.token)
    return NextResponse.json({
      sucesso: true,
      envio,
      url,
    })
  } catch (e: any) {
    return NextResponse.json({ erro: e.message || 'Erro interno' }, { status: 500 })
  }
}
