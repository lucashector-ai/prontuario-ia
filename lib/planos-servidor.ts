/** Plano da clínica no servidor (créditos de IA: lib/creditos-servidor.ts). */
import { NextResponse } from 'next/server'
import { supabaseServidor as db } from '@/lib/servidor'
import { NOME_PLANO, NOME_RECURSO, recursoLiberado, semVaga, type Recurso } from '@/lib/planos'

export async function planoDaClinica(clinicaId: string | null | undefined): Promise<string | null> {
  if (!clinicaId) return null
  const { data } = await db.from('clinicas').select('plano').eq('id', clinicaId).maybeSingle()
  return (data as any)?.plano ?? null
}

/** Recurso fora do plano: devolve a resposta de recusa. A tela já esconde; aqui é o que vale. */
export async function foraDoPlano(clinicaId: string | null | undefined, r: Recurso) {
  const plano = await planoDaClinica(clinicaId)
  if (recursoLiberado(plano, r)) return null
  return NextResponse.json({ error: `${NOME_RECURSO[r]} não faz parte do plano ${NOME_PLANO[plano || ''] || 'atual'}. Veja os planos em Plano e créditos.`, limite_plano: true }, { status: 402 })
}

/** Recado se a equipe já está no limite do plano; null se cabe mais uma pessoa. */
export async function equipeCheia(clinicaId: string, cargoNovo: string, menos?: string): Promise<string | null> {
  // `*`: a coluna de profissionais adicionais (migration 0038) pode ainda não existir
  const [{ data: c }, { data: equipe, error }] = await Promise.all([
    db.from('clinicas').select('*').eq('id', clinicaId).maybeSingle(),
    db.from('medicos').select('id, cargo').eq('clinica_id', clinicaId).eq('ativo', true),
  ])
  if (error) throw error
  return semVaga((c as any)?.plano, ((equipe || []) as any[]).filter(m => m.id !== menos), cargoNovo, Number((c as any)?.profissionais_extras) || 0)
}
