'use client'
/**
 * Retornos: quem já deveria ter voltado, quem sumiu há meses (reativação) e as campanhas enviadas.
 * ?demo=1 mostra dados de exemplo e não grava nada.
 */
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Stethoscope } from '@/components/icones'
import { EstiloGestao } from '@/components/pacientes/base'
import { supabase } from '@/lib/supabase'
import { usePageHeader } from '@/components/shell/header-context'
import { Card, EmptyState, Select, Tabs } from '@/components/ui'
import { ehDemo } from '@/components/retornos/datas'
import { CLINICA_DEMO, MEDICO_DEMO } from '@/lib/demo'
import AbaRetornos from './AbaRetornos'
import AbaReativacao from './AbaReativacao'
import AbaCampanhas from './AbaCampanhas'
import { FILTRO_APOIO, veClinicaToda } from '@/lib/cargos'

type Aba = 'retornos' | 'reativacao' | 'campanhas'

export type MedicoCtx = { id: string; nome: string; clinicaNome: string }

export default function RetornosPage() {
  const router = useRouter()
  const demo = useMemo(ehDemo, [])
  const [aba, setAba] = useState<Aba>('retornos')
  const [medicos, setMedicos] = useState<any[]>([])
  const [medicoId, setMedicoId] = useState<string>('')
  const [clinicaNome, setClinicaNome] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [versaoCampanhas, setVersaoCampanhas] = useState(0)

  usePageHeader('Retornos', 'Quem já deveria ter voltado')

  useEffect(() => { try { const a = localStorage.getItem('c360-retornos-aba') as Aba; if (a === 'reativacao' || a === 'campanhas') setAba(a) } catch {} }, [])
  const trocarAba = (a: string) => { setAba(a as Aba); try { localStorage.setItem('c360-retornos-aba', a) } catch {} }

  // Quem está usando: admin da clínica / recepcionista → médicos da clínica; médico → ele mesmo
  useEffect(() => {
    (async () => {
      // Demonstração: médicos fictícios, nada vai ao banco
      if (demo) {
        setClinicaNome(CLINICA_DEMO.nome)
        setMedicos([{ id: MEDICO_DEMO.id, nome: MEDICO_DEMO.nome }, { id: 'demo-medico-2', nome: 'Dr. Marcos Vieira' }])
        setMedicoId(MEDICO_DEMO.id)
        setCarregando(false)
        return
      }
      try { const c = localStorage.getItem('clinica'); if (c) setClinicaNome(JSON.parse(c).nome || '') } catch {}
      const ca = localStorage.getItem('clinica_admin')
      const m = localStorage.getItem('medico')
      if (!ca && !m) { router.push('/login'); return }
      const usuario = JSON.parse((ca || m)!)
      const daClinica = async (clinicaId: string) => (await supabase.from('medicos').select('id, nome, clinica_id')
        .eq('clinica_id', clinicaId).not('cargo', 'in', FILTRO_APOIO).eq('ativo', true).order('criado_em', { ascending: true })).data || []
      let lista: any[] = []
      if (veClinicaToda(usuario.cargo, !!ca)) lista = usuario.clinica_id ? await daClinica(usuario.clinica_id) : ca ? [] : [usuario]
      else lista = [usuario]
      setMedicos(lista)
      let salvo = ''
      try { salvo = localStorage.getItem('c360-retornos-medico') || '' } catch {}
      setMedicoId(lista.find(x => x.id === salvo)?.id || lista.find(x => x.id === usuario.id)?.id || lista[0]?.id || '')
      if (usuario.clinica_id && !clinicaNome) {
        supabase.from('clinicas').select('nome').eq('id', usuario.clinica_id).maybeSingle().then(({ data }) => data?.nome && setClinicaNome(data.nome))
      }
      setCarregando(false)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, demo])

  const medico = medicos.find(m => m.id === medicoId)
  const ctx: MedicoCtx | null = medico ? { id: medico.id, nome: medico.nome || '', clinicaNome } : null

  if (!carregando && !ctx) {
    return (
      <div className="c360-pagina"><Card>
        <EmptyState icon={Stethoscope} titulo="Nenhum médico ativo" descricao="Retornos e campanhas pertencem à agenda de um médico. Cadastre um em Equipe para começar." />
      </Card></div>
    )
  }

  return (
    <div className="c360-pagina gc">
      <EstiloGestao />
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div className="gc-filtros"><Tabs style={{ marginBottom: 0 }} ativa={aba} onChange={trocarAba} tabs={[{ id: 'retornos', label: 'Retornos' }, { id: 'reativacao', label: 'Sem consulta há meses' }, { id: 'campanhas', label: 'Campanhas' }]} /></div>
        {medicos.length > 1 && (
          <Select value={medicoId} aria-label="Médico" style={{ width: 220, maxWidth: '100%' }} onChange={e => { setMedicoId(e.target.value); try { localStorage.setItem('c360-retornos-medico', e.target.value) } catch {} }}>
            {medicos.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </Select>
        )}
      </div>

      {!ctx ? <div role="status" aria-label="Carregando" className="c360-skel" style={{ height: 420, borderRadius: 16 }} />
        : aba === 'retornos' ? <AbaRetornos key={ctx.id} medico={ctx} demo={demo} />
          : aba === 'reativacao' ? <AbaReativacao key={ctx.id} medico={ctx} demo={demo} onCampanhaCriada={() => setVersaoCampanhas(v => v + 1)} irParaCampanhas={() => trocarAba('campanhas')} />
            : <AbaCampanhas key={ctx.id + versaoCampanhas} medico={ctx} demo={demo} irParaReativacao={() => trocarAba('reativacao')} />}
    </div>
  )
}
