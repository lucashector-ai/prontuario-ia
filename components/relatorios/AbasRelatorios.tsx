'use client'
/** Abas da área de Relatórios. "Atendimento do dia" é outra rota (/gestao) e só aparece para quem administra a clínica. */
import { useRouter } from 'next/navigation'
import { Tabs } from '@/components/ui'
import { usePerfil } from '@/components/shell/usePerfil'
import { comDemo } from '@/lib/demo'

export type AbaRelatorio = 'dia' | 'gestao' | 'evolucao'

export function AbasRelatorios({ ativa, onTrocar }: { ativa: AbaRelatorio; onTrocar?: (a: 'gestao' | 'evolucao') => void }) {
  const router = useRouter()
  const { gestor } = usePerfil()
  const abas = [...(gestor || ativa === 'dia' ? [{ id: 'dia', label: 'Atendimento do dia' }] : []), { id: 'gestao', label: 'Gestão' }, { id: 'evolucao', label: 'Evolução' }]
  return (
    <Tabs tabs={abas} ativa={ativa} style={{ marginBottom: 0 }} onChange={id => {
      if (id === ativa) return
      if (id === 'dia') router.push(comDemo('/gestao'))
      else if (onTrocar) onTrocar(id as 'gestao' | 'evolucao')
      else router.push(comDemo(id === 'evolucao' ? '/relatorios?aba=evolucao' : '/relatorios'))
    }} />
  )
}
