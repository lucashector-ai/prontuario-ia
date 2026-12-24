'use client'


import { tokens } from '@/lib/design-tokens'
type Props = {
  onClick: () => void
  variant?: 'primary' | 'compact' | 'floating'
  disabled?: boolean
  disabledReason?: string
}

export function BotaoMemed({ onClick, variant = 'primary', disabled, disabledReason }: Props) {
  const cfg = {
    primary:  { padding: '8px 14px',  fontSize: 13.5, gap: 8,  logoH: 16, label: 'Prescrever com', shadow: false },
    compact:  { padding: '5px 10px',  fontSize: 13, gap: 6,  logoH: 13, label: 'Prescrever com', shadow: false },
    floating: { padding: '12px 18px', fontSize: 13, gap: 10, logoH: 18, label: 'Prescrever com', shadow: true },
  }[variant]

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={disabled ? disabledReason : 'Prescrever com Memed'}
      style={{
        padding: cfg.padding,
        fontSize: cfg.fontSize,
        gap: cfg.gap,
        background: tokens.bg.card,
        color: tokens.text.primary,
        border: `1px solid ${tokens.border.default}`,
        borderRadius: 10,
        fontWeight: 500,
        cursor: disabled ? 'not-allowed' : 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        opacity: disabled ? 0.45 : 1,
        boxShadow: cfg.shadow ? '0 8px 24px rgba(20,30,50,0.14)' : 'none',
        fontFamily: 'inherit',
        minHeight: variant === 'compact' ? 30 : 38,
        transition: 'background-color .2s',
        whiteSpace: 'nowrap',
      }}
      onMouseEnter={(e) => { if (!disabled) e.currentTarget.style.background = tokens.bg.hover }}
      onMouseLeave={(e) => { e.currentTarget.style.background = tokens.bg.card }}
    >
      <span>{cfg.label}</span>
      <img src="/memed-logo.svg" alt="Memed" height={cfg.logoH} style={{ height: cfg.logoH, width: 'auto', display: 'block', opacity: disabled ? 0.5 : 1 }}/>
    </button>
  )
}
