import { CircleAlert } from '@/components/icones'
import { cartaoPublico } from '@/components/publico/CascaPublica'
import { Icon } from '@/components/ui'

/** Botões do portal: altos para o toque. */
export const GRANDE: React.CSSProperties = { height: 52, fontSize: 16, borderRadius: 14 }

export function Secao({ titulo, lado, texto, children }: { titulo: string; lado?: React.ReactNode; texto?: string; children?: React.ReactNode }) {
  return (
    <section style={{ ...cartaoPublico, padding: 20, display: 'grid', gap: 14, gridTemplateColumns: 'minmax(0,1fr)' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}><h2 style={{ margin: 0, fontSize: 17, fontWeight: 600, letterSpacing: '-.015em' }}>{titulo}</h2>{lado}</div>
        {texto && <p style={{ margin: '4px 0 0', fontSize: 15, lineHeight: 1.5, color: 'var(--texto-2)' }}>{texto}</p>}
      </div>
      {children}
    </section>
  )
}

export function AvisoPortal({ children }: { children: React.ReactNode }) {
  return <div role="alert" style={{ display: 'flex', gap: 8, padding: '12px 14px', borderRadius: 12, background: 'var(--atencao-fundo)', color: 'var(--atencao)', fontSize: 14.5, lineHeight: 1.45 }}><Icon icon={CircleAlert} size={18} style={{ flexShrink: 0, marginTop: 1 }} /><span>{children}</span></div>
}
