'use client'
/** Hipóteses diagnósticas sugeridas pela IA em uma consulta. */
import { Card } from '@/components/ui'

type Hipotese = { nome: string; probabilidade?: 'alta' | 'media' | 'baixa' | string; justificativa?: string }
const CHANCE: Record<string, string> = { alta: 'Mais provável', media: 'Possível', 'média': 'Possível', baixa: 'Menos provável' }

export function HipotesesCard({ hipoteses }: { hipoteses: any }) {
  const lista: Hipotese[] = Array.isArray(hipoteses) ? hipoteses : []
  if (lista.length === 0) return null
  return (
    <Card titulo="Hipóteses da IA">
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {lista.map((h, i) => (
          <li key={i} style={{ padding: '12px 0', borderTop: i ? '1px solid var(--linha)' : 'none', fontSize: 13.5, lineHeight: 1.5 }}>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 500, minWidth: 0 }}>{h.nome}</span>
              {h.probabilidade && <span style={{ color: 'var(--texto-3)', fontSize: 13, flexShrink: 0 }}>{CHANCE[h.probabilidade.toLowerCase()] || h.probabilidade}</span>}
            </div>
            {h.justificativa && <div style={{ color: 'var(--texto-2)' }}>{h.justificativa}</div>}
          </li>
        ))}
      </ul>
    </Card>
  )
}
