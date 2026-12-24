'use client'
/** Saldo de créditos de IA do mês: cartão completo (página de Planos) e linha curta (menu da conta). */
import { useEffect, useState } from 'react'
import { tokens as T } from '@/lib/design-tokens'
import { Card, ProgressBar } from '@/components/ui'
import { tokenSessao } from '@/lib/supabase'
import { fmtCreditos, type Saldo } from '@/lib/creditos'
import { ehDemo } from '@/lib/demo'

type Dados = { saldo: Saldo | null; porMotivo: Record<string, { vezes: number; creditos: number }> }

const NOME_MOTIVO: Record<string, string> = { consulta: 'Consultas com IA', exame: 'Análises de exame', assistente: 'Perguntas ao assistente', sofia: 'Conversas da Sofia' }
const NOME_PLANO: Record<string, string> = { gratis: 'Grátis', solo: 'Solo', clinica: 'Clínica', pro: 'Pro' }

export function useCreditos() {
  const [dados, setDados] = useState<Dados | null>(null)
  useEffect(() => {
    // Demonstração: saldo de exemplo
    if (ehDemo()) { setDados({ saldo: { plano: 'pro', limite: 1000, extras: 0, usados: 386, disponivel: 614 }, porMotivo: { consulta: { vezes: 92, creditos: 276 }, exame: { vezes: 18, creditos: 54 }, assistente: { vezes: 31, creditos: 31 }, sofia: { vezes: 250, creditos: 25 } } }); return }
    const t = tokenSessao()
    fetch('/api/creditos', { headers: t ? { Authorization: `Bearer ${t}` } : {} })
      .then(r => r.ok ? r.json() : null).then(setDados).catch(() => {})
  }, [])
  return dados
}

/** "128 de 250 créditos", para o menu da conta. Nada aparece em conta sem limite. */
export function SaldoCurto() {
  const d = useCreditos()
  const s = d?.saldo
  if (!s || s.limite === null || s.disponivel === null) return null
  const total = s.limite + s.extras
  const baixo = s.disponivel <= total * 0.1
  return (
    <span style={{ fontSize: 12, color: baixo ? T.status.danger : T.text.tertiary }}>
      {fmtCreditos(s.disponivel)} de {fmtCreditos(total)} créditos de IA
    </span>
  )
}

export function CartaoSaldo() {
  const d = useCreditos()
  const s = d?.saldo
  if (!s) return null
  const semLimite = s.limite === null
  const total = (s.limite || 0) + s.extras
  const baixo = !semLimite && (s.disponivel || 0) <= total * 0.1
  const virada = new Date(); virada.setMonth(virada.getMonth() + 1, 1)
  return (
    <Card padding={24}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px 16px', flexWrap: 'wrap' }}>
        <h2 style={{ flex: '1 1 220px', margin: 0, fontSize: 17, fontWeight: 600, letterSpacing: '-.02em' }}>Créditos de IA deste mês</h2>
        {!semLimite && (
          <span style={{ fontSize: 13.5, color: 'var(--texto-2)', fontVariantNumeric: 'tabular-nums' }}>
            <b style={{ fontSize: 24, fontWeight: 600, letterSpacing: '-.03em', color: baixo ? 'var(--erro)' : 'var(--texto)' }}>{fmtCreditos(s.disponivel || 0)}</b> de {fmtCreditos(total)} disponíveis
          </span>
        )}
      </div>
      <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--texto-3)' }}>
        {s.plano ? `Plano ${NOME_PLANO[s.plano] || s.plano}` : 'Sua conta'}{semLimite ? ', sem limite de créditos' : `, renova em ${virada.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}`}
        {s.extras > 0 && `. Inclui ${fmtCreditos(s.extras)} créditos de pacotes extras`}
      </p>
      {!semLimite && <div style={{ marginTop: 14 }}><ProgressBar valor={total ? Math.min(100, (s.usados / total) * 100) : 0} cor={baixo ? T.status.danger : T.brand.primary} /></div>}
      {baixo && <p role="status" style={{ margin: '12px 0 0', fontSize: 13.5, color: 'var(--erro)' }}>Seus créditos estão acabando. Peça um pacote abaixo para não parar a IA.</p>}
      {d && Object.keys(d.porMotivo).length > 0 && (
        <table style={{ width: '100%', marginTop: 16, borderCollapse: 'separate', borderSpacing: 0, fontSize: 13.5, fontVariantNumeric: 'tabular-nums' }}>
          <thead><tr>{['Uso no mês', 'Vezes', 'Créditos'].map((h, i) => <th key={h} style={{ height: 34, padding: '0 8px', fontWeight: 400, fontSize: 13, color: 'var(--texto-2)', background: 'var(--apagado)', textAlign: i ? 'right' : 'left', borderRadius: i === 0 ? '10px 0 0 10px' : i === 2 ? '0 10px 10px 0' : 0 }}>{h}</th>)}</tr></thead>
          <tbody>
            {Object.entries(d.porMotivo).map(([m, v], k, l) => (
              <tr key={m}>{[NOME_MOTIVO[m] || m, v.vezes, fmtCreditos(v.creditos)].map((c, i) => <td key={i} style={{ height: 44, padding: '0 8px', textAlign: i ? 'right' : 'left', color: i ? 'var(--texto-2)' : 'var(--texto)', borderBottom: k < l.length - 1 ? '1px solid var(--linha)' : 0 }}>{c}</td>)}</tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  )
}
