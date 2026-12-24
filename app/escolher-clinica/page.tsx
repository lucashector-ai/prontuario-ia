'use client'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Building2 } from '@/components/icones'
import { listarUnidades, trocarDeUnidade, type UnidadeResumo } from '@/lib/unidades-cliente'
import { ehDemo } from '@/lib/demo'
import { TelaAzul, TituloAzul, ColunaAzul, CampoAzul, OpcaoAzul, AvisoAzul } from '@/components/azul'

const PAPEL: Record<string, string> = { admin: 'Administração', dono: 'Administração', medico: 'Médico', recepcao: 'Recepção', enfermagem: 'Enfermagem', atendente: 'Mensagens' }
const DEMO = ['Jardins', 'Moema'].map((nome, i) => ({ vinculo_id: nome, papel: 'medico', clinica_id: String(i), nome: `Clínica ${nome}`, apelido: null, organizacao: '', tipo_conta: 'rede' }))
const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Para quem atende em mais de uma clínica: escolhe onde vai trabalhar agora. */
export default function EscolherClinica() {
  const router = useRouter()
  const [lista, setLista] = useState<UnidadeResumo[] | null>(null)
  const [busca, setBusca] = useState('')
  const [erro, setErro] = useState('')
  const [abrindo, setAbrindo] = useState('')

  useEffect(() => {
    if (ehDemo()) { setLista(DEMO); return }
    listarUnidades().then(({ unidades }) => {
      if (unidades.length < 2) router.replace('/dashboard')
      else setLista(unidades)
    }).catch(() => router.replace('/dashboard'))
  }, [router])

  const visiveis = useMemo(() => (lista || []).filter(u => semAcento(`${u.apelido || ''} ${u.nome}`).includes(semAcento(busca))).slice(0, 4), [lista, busca])

  const abrir = async (u: UnidadeResumo) => {
    if (ehDemo()) { router.push('/dashboard'); return }
    setAbrindo(u.vinculo_id); setErro('')
    try { await trocarDeUnidade(u.clinica_id, u.papel) }
    catch (e: any) { setErro(e?.message || 'Não foi possível abrir esta clínica. Tente de novo.'); setAbrindo('') }
  }

  if (!lista) return <div className="az" />
  return (
    <TelaAzul rodape={<span>Você troca de clínica depois, no menu da sua conta.</span>}>
      <TituloAzul largura="7em">Onde você vai atender agora?</TituloAzul>
      <ColunaAzul>
        {erro && <AvisoAzul>{erro}</AvisoAzul>}
        {lista.length > 4 && <CampoAzul claro rotulo="Buscar clínica" type="search" value={busca} onChange={e => setBusca(e.target.value)} />}
        {visiveis.map((u, i) => (
          <OpcaoAzul key={u.vinculo_id} principal={i === 0 && lista.length <= 4} icone={Building2} titulo={u.apelido || u.nome} disabled={!!abrindo}
            apoio={abrindo === u.vinculo_id ? 'Abrindo…' : PAPEL[u.papel] || undefined} onClick={() => abrir(u)} />
        ))}
        {!visiveis.length && <p role="status" style={{ margin: 0, fontSize: 17 }}>Nenhuma clínica com esse nome.</p>}
      </ColunaAzul>
    </TelaAzul>
  )
}
