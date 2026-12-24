'use client'
/**
 * Início, conforme quem entra:
 *   conta da clínica            → Visão da clínica
 *   quem atende e administra    → Visão da clínica ou Meu dia (a escolha fica neste computador)
 *   quem só atende, ou trabalha sozinho → Meu dia
 *   recepção e enfermagem       → o próprio posto de trabalho
 */
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { SegmentedControl } from '@/components/ui'
import { MeuDia } from '@/components/inicio/MeuDia'
import { VisaoClinica } from '@/components/inicio/VisaoClinica'
import { supabase } from '@/lib/supabase'
import { ehApoio, FILTRO_APOIO } from '@/lib/cargos'
import { comDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'

type Vista = 'clinica' | 'meu_dia'
const CHAVE = 'c360-inicio'

export default function Inicio() {
  const router = useRouter()
  const [conta, setConta] = useState<{ medico: { id: string } | null; clinica: boolean } | null>(null)
  const [vista, setVista] = useState<Vista>('clinica')

  useEffect(() => {
    try { if (localStorage.getItem(CHAVE) === 'meu_dia') setVista('meu_dia') } catch {}
    if (ehDemo()) { setConta({ medico: { id: MEDICO_DEMO.id }, clinica: true }); return }
    if (localStorage.getItem('clinica_admin')) { setConta({ medico: null, clinica: true }); return }
    const m = JSON.parse(localStorage.getItem('medico') || 'null')
    if (!m) { router.push('/login'); return }
    if (ehApoio(m.cargo)) { router.replace(comDemo(m.cargo === 'enfermagem' ? '/atendimento/triagem' : '/atendimento/recepcao')); return }
    if (m.cargo !== 'admin' || !m.clinica_id) { setConta({ medico: { id: m.id }, clinica: false }); return }
    // Um profissional só, mesmo com recepção, não precisa de duas visões
    supabase.from('medicos').select('id', { count: 'exact', head: true }).eq('clinica_id', m.clinica_id).eq('ativo', true).not('cargo', 'in', FILTRO_APOIO)
      .then(({ count }) => setConta({ medico: { id: m.id }, clinica: (count || 0) > 1 }))
  }, [router])

  if (!conta) return null
  const trocar = (v: Vista) => { setVista(v); try { localStorage.setItem(CHAVE, v) } catch {} }
  const topo = conta.medico && conta.clinica
    ? <div><SegmentedControl<Vista> value={vista} onChange={trocar} options={[{ value: 'clinica', label: 'Clínica' }, { value: 'meu_dia', label: 'Meu dia' }]} /></div> : undefined
  return conta.clinica && (vista === 'clinica' || !conta.medico) ? <VisaoClinica topo={topo} /> : <MeuDia medico={conta.medico!} topo={topo} />
}
