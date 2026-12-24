'use client'
/** Dados do paciente que a consulta mostra (telas azuis e coluna da ficha). */
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { ehDemo } from '@/lib/demo'
import { consultasDemo, pacienteDemo } from '@/lib/demo-dados'
import { carregarFicha } from '@/lib/atendimento/cliente'
import { normalizarConvenio } from '@/lib/convenios'
import { idade } from '@/components/atendimento/partes'

export type ConsultaAnterior = { id: string; criado_em: string; avaliacao?: string | null; plano?: string | null; cids?: any; hipoteses?: any; diagnostico_principal?: string | null }
export type PessoaDaConsulta = {
  id: string; nome: string; primeiro: string; foto: string | null; sexo: string | null; idade: number | null; convenio: string | null
  alergias: string[]; problemas: string[]; emUso: string[]; motivo: string | null
  semHistorico?: boolean   // as consultas anteriores não carregaram: não dizer que não existem
  ficha?: 'carregando' | 'falhou'   // sem a ficha não dá para afirmar que não há alergia
}

const lista = (v: any): string[] => (Array.isArray(v) ? v.map(x => typeof x === 'string' ? x : x?.descricao || x?.codigo || '') : String(v || '').split(/[\n;]/).flatMap(x => x.split(/,(?!\d)/)))
  .map(x => x.trim().replace(/^[•\-*]\s*/, '')).filter(Boolean)
/** "Nega", "nenhuma", "sem alergias": não é alergia. Qualquer outro texto aparece, mesmo que estranho. */
const semAlergia = (s: string) => /^(n[ãa]o( (tem|possui|h[áa]|relata|refere))?( alergias?)?|nega( alergias?)?|nenhuma?( alergias?)?( conhecidas?)?|sem alergias?( conhecidas?)?|nkda|n\/a|-+)\.?$/i.test(s)

export function montarPessoa(p: any, motivo?: string | null): PessoaDaConsulta {
  const sexo = String(p.sexo || p.genero || '').trim().toUpperCase()[0] || null
  return {
    id: p.id, nome: p.nome || 'Paciente', primeiro: (p.nome || 'Paciente').split(' ')[0], foto: p.foto_url || null, sexo, idade: idade(String(p.data_nascimento || '').slice(0, 10)),
    convenio: p.convenio ? normalizarConvenio(p.convenio) : null, alergias: lista(p.alergias).filter(a => !semAlergia(a)),
    problemas: lista(p.comorbidades), emUso: lista(p.medicamentos_uso), motivo: motivo?.trim() || null,
  }
}

const junta = (l: string[]) => l.length < 2 ? l[0] || '' : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]
export const alergiaEmFrase = (l: string[]) => `Alergia a ${junta(l.map(x => x[1] && x[1] === x[1].toUpperCase() ? x : x[0].toLowerCase() + x.slice(1)))}`

export function usePessoa(pacienteId: string | null) {
  const [dados, setDados] = useState<{ id: string; pessoa: PessoaDaConsulta | null; bruto: any; anteriores: ConsultaAnterior[] } | null>(null)
  useEffect(() => {
    if (!pacienteId) { setDados(null); return }
    let vivo = true
    const pronto = (bruto: any, anteriores: ConsultaAnterior[], motivo: string | null, semHistorico = false) => { if (vivo) setDados({ id: pacienteId, pessoa: bruto ? { ...montarPessoa(bruto, motivo), semHistorico } : null, bruto, anteriores }) }
    ;(async () => {
      if (ehDemo()) {
        const pd = pacienteDemo(pacienteId)
        if (pd) return pronto(pd, consultasDemo(pd), pd.ultimaHaDias == null ? 'Primeira consulta' : 'Retorno com exames')
        const f = await carregarFicha(pacienteId)
        return pronto(f.paciente, f.consultas, f.agendamento?.motivo || null)
      }
      const ini = new Date(); ini.setHours(0, 0, 0, 0)
      const fim = new Date(ini.getTime() + 864e5)
      const [{ data: p }, { data: cs, error: erroConsultas }, { data: ag }] = await Promise.all([
        supabase.from('pacientes').select('*').eq('id', pacienteId).maybeSingle(),
        supabase.from('consultas').select('id, criado_em, hipoteses, cids, avaliacao, plano').eq('paciente_id', pacienteId).order('criado_em', { ascending: false }).limit(5),
        supabase.from('agendamentos').select('motivo').eq('paciente_id', pacienteId).gte('data_hora', ini.toISOString()).lt('data_hora', fim.toISOString()).neq('status', 'cancelado').order('data_hora').limit(1),
      ])
      pronto(p, cs || [], (ag as any)?.[0]?.motivo || null, !!erroConsultas)
    })().catch(() => pronto(null, [], null))
    return () => { vivo = false }
  }, [pacienteId])
  const meu = dados?.id === pacienteId ? dados : null
  return { pessoa: meu?.pessoa || null, bruto: meu?.bruto || null, anteriores: meu?.anteriores || [], carregando: !!pacienteId && !meu }
}
