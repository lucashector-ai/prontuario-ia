'use client'
/** Abas de Relatórios. "Atendimento" (espera, fila, triagem) só aparece para quem administra e no plano com recepção. */
import { Tabs } from '@/components/ui'

export type AbaRelatorio = 'gestao' | 'atendimento' | 'evolucao'

export function AbasRelatorios({ ativa, comAtendimento, onTrocar }: { ativa: AbaRelatorio; comAtendimento: boolean; onTrocar: (a: AbaRelatorio) => void }) {
  const abas = [{ id: 'gestao', label: 'Gestão' }, ...(comAtendimento ? [{ id: 'atendimento', label: 'Atendimento' }] : []), { id: 'evolucao', label: 'Evolução' }]
  return <Tabs tabs={abas} ativa={ativa} style={{ marginBottom: 0 }} onChange={id => onTrocar(id as AbaRelatorio)} />
}
