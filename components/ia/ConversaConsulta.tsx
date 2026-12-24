'use client'
/**
 * Transcrição exibida como conversa: quem falou em cima, a fala embaixo.
 * Aceita texto rotulado ("Médico: …", "Paciente: …", "Falante 2: …") ou texto corrido.
 *
 *   <ConversaConsulta texto={transcricao} parcial={parcial} />
 */
import { tokens as T } from '@/lib/design-tokens'
import { lerConversa } from '@/lib/transcricao/papeis'

export default function ConversaConsulta({ texto, parcial, compacto }: { texto: string; parcial?: string; compacto?: boolean }) {
  const turnos = lerConversa(texto)
  const falado = turnos.some(t => t.rotulo)
  const p: React.CSSProperties = { margin: 0, fontSize: compacto ? 13.5 : 14.5, lineHeight: 1.6, color: T.text.primary, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }
  return (
    <div role={falado ? 'log' : undefined} aria-label={falado ? 'Conversa da consulta' : undefined} style={{ display: 'flex', flexDirection: 'column', gap: compacto ? 12 : 16 }}>
      {turnos.map((t, i) => (
        <div key={i} style={{ marginTop: i > 0 && t.rotulo && turnos[i - 1].rotulo === t.rotulo ? -8 : 0 }}>
          {t.rotulo && (i === 0 || turnos[i - 1].rotulo !== t.rotulo) && <div style={{ marginBottom: 2, fontSize: 13, color: t.papel === 'medico' ? 'var(--azul-texto)' : T.text.tertiary }}>{t.rotulo}</div>}
          <p style={p}>{t.texto}</p>
        </div>
      ))}
      {parcial ? <p style={{ ...p, color: T.text.tertiary }}>{parcial}</p> : null}
    </div>
  )
}
