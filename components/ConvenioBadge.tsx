import { tokens } from '@/lib/design-tokens'
import { normalizarConvenio } from '@/lib/convenios'

/** Nome do convênio padronizado, em texto simples (o design reserva cor para situação). */
export function ConvenioBadge({ convenio, size = 'md', style }: {
  convenio?: string | null
  size?: 'sm' | 'md'
  style?: React.CSSProperties
}) {
  const nome = normalizarConvenio(convenio)
  return (
    <span title={nome} style={{
      display: 'inline-block', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'bottom',
      fontSize: size === 'sm' ? 12.5 : 13, color: tokens.text.secondary, ...style,
    }}>{nome}</span>
  )
}
