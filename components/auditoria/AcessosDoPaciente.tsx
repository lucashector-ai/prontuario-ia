'use client'
/**
 * Card "Quem abriu esta ficha" (ficha do paciente).
 *
 *   <AcessosDoPaciente pacienteId={id} />
 *   <AcessosDoPaciente pacienteId={id} limite={8} onVerTodos={() => ...} />
 */
import { useEffect, useState } from 'react'
import { Avatar, Button, Card } from '@/components/ui'
import type { RegistroAuditoria } from '@/lib/auditoria'
import { ROTULO_USUARIO } from '@/lib/auditoria'
import { buscarAuditoria, dadosDemoAuditoria, fmtDataHora, fmtRelativo, fraseAcesso } from './util'
import { ehDemo as modoDemo } from '@/lib/demo'

export default function AcessosDoPaciente({ pacienteId, limite = 5, demo, onVerTodos }: {
  pacienteId: string
  limite?: number
  demo?: boolean
  onVerTodos?: () => void
}) {
  const [registros, setRegistros] = useState<RegistroAuditoria[]>([])
  const [carregando, setCarregando] = useState(true)
  const [ausente, setAusente] = useState(false)

  useEffect(() => {
    if (!pacienteId) return
    let vivo = true
    let ehDemo = !!demo
    try { if (modoDemo()) ehDemo = true } catch {}
    if (ehDemo) {
      setRegistros(dadosDemoAuditoria(pacienteId).filter(r => r.paciente_id === pacienteId).slice(0, limite))
      setCarregando(false)
      return
    }
    setCarregando(true)
    buscarAuditoria({ pacienteId }, 1, limite)
      .then(r => { if (vivo) { setRegistros(r.registros); setAusente(!!r.tabela_ausente) } })
      .catch(() => {})
      .finally(() => { if (vivo) setCarregando(false) })
    return () => { vivo = false }
  }, [pacienteId, limite, demo])

  return (
    <Card padding={0}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '14px 20px 8px' }}>
        <h2 style={{ margin: 0, flex: 1, fontSize: 15, fontWeight: 600, letterSpacing: '-.01em' }}>Quem abriu esta ficha</h2>
        {onVerTodos && registros.length > 0 && <Button variant="ghost" size="sm" onClick={onVerTodos}>Ver todos</Button>}
      </div>
      {carregando ? (
        <div role="status" aria-label="Carregando" style={{ padding: '4px 20px 16px', display: 'grid', gap: 8 }}>{[0, 1, 2].map(i => <div key={i} className="c360-skel" style={{ height: 30, borderRadius: 8 }} />)}</div>
      ) : !registros.length ? (
        <p style={{ margin: 0, padding: '0 20px 18px', fontSize: 13.5, lineHeight: 1.5, color: 'var(--texto-2)' }}>{ausente ? 'O registro de acessos ainda não está ativo na sua conta.' : 'Nenhum acesso registrado ainda.'}</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: '0 20px 8px' }}>
          {registros.map(r => (
            <li key={r.id} title={fmtDataHora(r.criado_em) + (r.ip ? ', IP ' + r.ip : '')} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderTop: '1px solid var(--linha)', fontSize: 13.5 }}>
              <Avatar nome={r.usuario_nome || '?'} size={28} />
              <span style={{ flex: 1, minWidth: 0, color: 'var(--texto-2)' }}><b style={{ fontWeight: 500, color: 'var(--texto)' }}>{r.usuario_nome || 'Usuário'}</b> {fraseAcesso(r)}
                <span style={{ display: 'block', fontSize: 12.5, color: 'var(--texto-3)' }}>{ROTULO_USUARIO[r.usuario_tipo] || r.usuario_tipo}{r.ip ? `, IP ${r.ip}` : ''}</span></span>
              <span style={{ fontSize: 13, color: 'var(--texto-3)', whiteSpace: 'nowrap' }}>{fmtRelativo(r.criado_em)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
