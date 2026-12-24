'use client'
/**
 * Design system da Clinical 360: componentes base do modo claro.
 * Regras em design/clinical360/DESIGN.md; valores em lib/design-tokens.ts. As telas azuis usam components/azul.
 *
 *   - Cartão: borda de 1px, raio 16, sem sombra. Sombra só no que flutua (menus, janelas).
 *   - Azul só em ação principal, item ativo, foco e link. Um botão principal por tela.
 *   - Situação sempre com ponto e texto. Rótulos nunca em caixa-alta. Pesos 400, 500 e 600.
 *   - Ícones Solar (components/icones), cinza em repouso, nunca em quadradinho colorido.
 */
import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { LucideIcon } from '@/components/icones'
import { X, ArrowUpRight, ArrowDownRight, Minus, Search, Check } from '@/components/icones'
import { tokens, tint } from '@/lib/design-tokens'
import { usePageHeader, useAcoesDoCabecalho } from '@/components/shell/header-context'

const T = tokens
const ICONE = '#5B6472'
const APAGADO = 'rgba(20,30,50,0.042)'

// ── Icon: contorno em repouso, preenchido quando ativo ───────────────────────

export function Icon({ icon: I, size = 18, active, color, style }: {
  icon: LucideIcon
  size?: number
  active?: boolean
  color?: string
  style?: React.CSSProperties
  strokeWidth?: number
}) {
  return <I size={size} strokeWidth={1.6} color={color} fill={active ? 'currentColor' : 'none'} style={{ flexShrink: 0, ...style }} aria-hidden />
}

/** Ícone de lista ou cartão: solto e cinza. Só ganha cor quando informa uma situação. */
export function IconTile({ icon, color, size = 38, iconSize, active, style }: {
  icon: LucideIcon
  color?: string
  size?: number
  iconSize?: number
  radius?: number
  active?: boolean
  style?: React.CSSProperties
}) {
  const situacao = color === T.status.danger || color === T.status.warning || color === T.status.success
  const lado = iconSize ?? (size >= 44 ? 24 : 19)
  return (
    <span style={{ ...style, width: lado, height: lado, background: 'none', border: 'none', flexShrink: 0, display: 'grid', placeItems: 'center', color: situacao ? color : active ? T.brand.primary : ICONE }}>
      <Icon icon={icon} size={lado} active={active} />
    </span>
  )
}

// ── Button ──────────────────────────────────────────────────────────────────

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark' | 'dangerSolid'
type ButtonSize = 'sm' | 'md' | 'lg'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: LucideIcon
  iconRight?: LucideIcon
  block?: boolean
}

const BTN_VARIANT: Record<ButtonVariant, React.CSSProperties> = {
  primary: { background: T.brand.primary, color: '#fff', border: '1px solid transparent' },
  secondary: { background: '#fff', color: T.text.primary, border: '1px solid rgba(20,30,50,0.10)' },
  ghost: { background: 'transparent', color: T.brand.primaryDark, border: '1px solid transparent' },
  danger: { background: '#fff', color: T.status.danger, border: '1px solid rgba(20,30,50,0.10)' },
  dangerSolid: { background: T.status.danger, color: '#fff', border: '1px solid transparent' },
  dark: { background: T.night[900], color: '#fff', border: '1px solid transparent' },
}
const BTN_HOVER: Record<ButtonVariant, string> = {
  primary: T.brand.primaryHover,
  secondary: '#fff',
  ghost: T.brand.primarySubtle,
  danger: T.status.dangerBg,
  dangerSolid: T.status.dangerHover,
  dark: T.night[800],
}
const BTN_SIZE: Record<ButtonSize, React.CSSProperties> = {
  sm: { height: 30, padding: '0 10px', fontSize: 13, borderRadius: 8 },
  md: { height: 34, padding: '0 12px', fontSize: 13, borderRadius: 10 },
  lg: { height: 40, padding: '0 16px', fontSize: 13.5, borderRadius: 10 },
}

export function Button({ variant = 'primary', size = 'md', icon, iconRight, block, style, disabled, children, onMouseEnter, onMouseLeave, ...props }: ButtonProps) {
  const [h, setH] = useState(false)
  return (
    <button
      {...props}
      className={`c360-botao ${props.className || ''}`}
      disabled={disabled}
      onMouseEnter={(e) => { setH(true); onMouseEnter?.(e) }}
      onMouseLeave={(e) => { setH(false); onMouseLeave?.(e) }}
      style={{
        boxSizing: 'border-box', cursor: disabled ? 'not-allowed' : 'pointer',
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        whiteSpace: 'nowrap', fontFamily: 'inherit', fontWeight: 500, lineHeight: 1,
        opacity: disabled ? 0.45 : 1,
        width: block ? '100%' : undefined,
        ...BTN_SIZE[size],
        ...BTN_VARIANT[variant],
        ...(h && !disabled ? { background: BTN_HOVER[variant] } : {}),
        ...style,
      }}
    >
      {icon && <Icon icon={icon} size={size === 'sm' ? 16 : 17} />}
      {children}
      {iconRight && <Icon icon={iconRight} size={16} />}
    </button>
  )
}

// ── IconButton — botão só-ícone ─────────────────────────────────────────────
// Aceita `icon` (Lucide, com mola no hover) ou children (svg legado).

export function IconButton({ icon, children, active, tone, size = 34, variant = 'ghost', badge, style, onMouseEnter, onMouseLeave, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: LucideIcon
  active?: boolean
  tone?: 'default' | 'danger'
  size?: number
  variant?: 'ghost' | 'outline'
  badge?: React.ReactNode
}) {
  const [h, setH] = useState(false)
  const danger = tone === 'danger'
  return (
    <button
      type="button"
      {...props}
      aria-label={props['aria-label'] || props.title}
      onMouseEnter={(e) => { setH(true); onMouseEnter?.(e) }}
      onMouseLeave={(e) => { setH(false); onMouseLeave?.(e) }}
      style={{
        position: 'relative', width: size, height: size, borderRadius: size < 32 ? 8 : 10, padding: 0,
        display: 'inline-grid', placeItems: 'center', cursor: props.disabled ? 'not-allowed' : 'pointer', flexShrink: 0,
        color: danger ? T.status.danger : active || h ? T.brand.primary : ICONE,
        background: active ? T.brand.primaryLight : h ? (danger ? T.status.dangerBg : APAGADO) : variant === 'outline' ? '#fff' : 'transparent',
        border: variant === 'outline' ? '1px solid rgba(20,30,50,0.10)' : 'none',
        opacity: props.disabled ? 0.45 : 1, transition: 'background .2s, color .2s',
        ...style,
      }}
    >
      {icon ? <Icon icon={icon} size={size < 32 ? 16 : 18} active={active} /> : children}
      {badge ? (
        <span style={{
          position: 'absolute', top: 1, right: 0, minWidth: 16, height: 16, padding: '0 4px', boxSizing: 'border-box',
          borderRadius: 8, background: T.brand.primary, color: '#fff', fontSize: 10.5, fontWeight: 600, lineHeight: '16px', textAlign: 'center',
        }}>{badge}</span>
      ) : null}
    </button>
  )
}

// ── Card: borda de 1px, sem sombra. Clicável: a borda fica mais forte ao passar. ──
// `titulo`/`acao` opcionais renderizam o cabeçalho padrão (15/600).

export function Card({ style, onClick, padding = 20, radius, hover, titulo, acao, children, onMouseEnter, onMouseLeave, ...props }: Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> & {
  padding?: number | string
  radius?: number
  hover?: boolean
  titulo?: React.ReactNode
  acao?: React.ReactNode
}) {
  const [h, setH] = useState(false)
  const on = (!!onClick || hover) && h
  const semPadding = padding === 0 || padding === '0' || padding === '0px'
  const teclado = onClick && !props.role ? {
    role: 'button', tabIndex: 0,
    onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click() }
    },
  } : {}
  return (
    <div
      {...teclado}
      {...props}
      onClick={onClick}
      onMouseEnter={(e) => { setH(true); onMouseEnter?.(e) }}
      onMouseLeave={(e) => { setH(false); onMouseLeave?.(e) }}
      style={{
        background: T.bg.card, border: `1px solid ${on ? 'rgba(20,30,50,0.18)' : T.border.default}`,
        borderRadius: radius ?? T.radius['2xl'], padding, transition: 'border-color .2s',
        cursor: onClick ? 'pointer' : undefined, ...style,
      }}
    >
      {(titulo || acao) && (
        // Cartão sem respiro (tabelas e listas até a borda): o cabeçalho ganha o próprio
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', minHeight: 30,
          ...(semPadding ? { padding: '14px 20px', borderBottom: `1px solid ${T.border.muted}` } : { marginBottom: 12 }),
        }}>
          <h3 style={{ margin: 0, flex: 1, fontSize: 15, fontWeight: 600, color: T.text.primary }}>{titulo}</h3>
          {acao}
        </div>
      )}
      {children}
    </div>
  )
}

/** Painel branco grande (raio 20) — superfície de conteúdo de uma página. */
export function Panel({ style, padding = 16, children, ...props }: React.HTMLAttributes<HTMLDivElement> & { padding?: number | string }) {
  return (
    <div {...props} style={{
      background: T.bg.card, border: `1px solid ${T.border.default}`, borderRadius: T.radius['3xl'],
      padding, ...style,
    }}>{children}</div>
  )
}

// ── Badge ───────────────────────────────────────────────────────────────────

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'pending' | 'accent'

// Situação = ponto e texto, sem fundo. `neutral` e `accent` são etiquetas (categoria, contagem), com fundo apagado.
const SITUACAO: Record<BadgeTone, { fg: string; ponto?: string; bg?: string }> = {
  neutral: { fg: T.text.secondary, ponto: '#B8B8BE', bg: APAGADO },
  accent: { fg: T.brand.primaryDark, ponto: T.brand.primary, bg: T.brand.primarySubtle },
  info: { fg: T.brand.primaryDark, ponto: T.brand.primary },
  success: { fg: T.status.success, ponto: '#2E9E68' },
  warning: { fg: T.status.warning, ponto: '#DB8A1C' },
  pending: { fg: T.status.warning, ponto: '#DB8A1C' },
  danger: { fg: T.status.danger, ponto: '#D9534A' },
}

export function Badge({ tone = 'neutral', children, style, dot, icon }: {
  tone?: BadgeTone
  children: React.ReactNode
  style?: React.CSSProperties
  dot?: boolean
  icon?: LucideIcon
}) {
  const c = SITUACAO[tone]
  const etiqueta = !!c.bg && !dot
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: etiqueta ? 5 : 8, fontSize: 13, fontWeight: 400, lineHeight: 1.4,
      color: c.fg, whiteSpace: 'nowrap', ...(etiqueta ? { fontSize: 12, padding: '2px 8px', borderRadius: 6, background: c.bg } : {}), ...style,
      ...(etiqueta ? {} : { background: 'none', border: 'none', padding: 0 }),
    }}>
      {icon ? <Icon icon={icon} size={14} /> : !etiqueta && <span style={{ width: 6, height: 6, borderRadius: '50%', background: c.ponto, flexShrink: 0 }} />}
      {children}
    </span>
  )
}

// ── Form: Input / Select / Textarea / Field ─────────────────────────────────
// Altura 40, raio 12, borda #E7E9EC; foco = borda lilás + ring 4px.

const campoBase: React.CSSProperties = {
  width: '100%', minHeight: 38, padding: '8px 12px', borderRadius: T.radius.input,
  border: `1px solid ${T.border.default}`, fontSize: 13.5, outline: 'none',
  boxSizing: 'border-box', background: T.bg.card, color: T.text.primary, fontFamily: 'inherit',
  transition: 'border-color .15s, box-shadow .15s',
}
const focar = (el: HTMLElement) => { el.style.borderColor = T.brand.primary; el.style.boxShadow = T.shadow.focusRing }
// Ao sair do campo volta para a borda definida pelo uso (ex.: vermelho de erro) ou a padrão
const desfocar = (el: HTMLElement, borda?: string) => { el.style.borderColor = borda || T.border.default; el.style.boxShadow = 'none' }

export function Input({ style, onFocus, onBlur, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      onFocus={(e) => { focar(e.currentTarget); onFocus?.(e) }}
      onBlur={(e) => { desfocar(e.currentTarget, style?.borderColor as string | undefined); onBlur?.(e) }}
      style={{ ...campoBase, ...style }}
    />
  )
}

export function Select({ style, onFocus, onBlur, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      onFocus={(e) => { focar(e.currentTarget); onFocus?.(e) }}
      onBlur={(e) => { desfocar(e.currentTarget, style?.borderColor as string | undefined); onBlur?.(e) }}
      style={{ ...campoBase, ...style }}
    />
  )
}

export function Textarea({ style, onFocus, onBlur, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      onFocus={(e) => { focar(e.currentTarget); onFocus?.(e) }}
      onBlur={(e) => { desfocar(e.currentTarget, style?.borderColor as string | undefined); onBlur?.(e) }}
      style={{ ...campoBase, resize: 'vertical', lineHeight: 1.5, ...style }}
    />
  )
}

export function Field({ label, children, style, hint }: {
  label: string
  children: React.ReactNode
  style?: React.CSSProperties
  hint?: string
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, ...style }}>
      <label style={{ fontSize: 13, fontWeight: 500, color: T.text.primary }}>{label}</label>
      {children}
      {hint && <span style={{ fontSize: 12.5, color: T.text.quaternary }}>{hint}</span>}
    </div>
  )
}

/** Busca = UMA barra com borda; o input interno não tem borda própria. */
export function SearchInput({ value, onChange, placeholder = 'Buscar…', style, trailing, autoFocus, inputRef, onKeyDown }: {
  inputRef?: React.Ref<HTMLInputElement>
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>
  value: string
  onChange: (v: string) => void
  placeholder?: string
  style?: React.CSSProperties
  trailing?: React.ReactNode
  autoFocus?: boolean
}) {
  const [f, setF] = useState(false)
  return (
    <label style={{
      display: 'flex', alignItems: 'center', gap: 8, height: 34, padding: '0 12px', borderRadius: T.radius.input,
      background: T.bg.card, border: `1px solid ${f ? T.brand.primary : 'rgba(20,30,50,0.10)'}`,
      boxShadow: f ? T.shadow.focusRing : 'none', color: T.text.tertiary, cursor: 'text',
      transition: 'border-color .15s, box-shadow .15s', ...style,
    }}>
      <Icon icon={Search} size={16} />
      <input
        ref={inputRef}
        onKeyDown={onKeyDown}
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setF(true)}
        onBlur={() => setF(false)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="c360-campo-interno"
        style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontSize: 13, color: T.text.primary, padding: 0, minHeight: 0, boxShadow: 'none' }}
      />
      {trailing}
    </label>
  )
}

// Abas e filtros: trilho apagado, opção ativa branca
const trilho: React.CSSProperties = { display: 'flex', padding: 2, gap: 2, background: APAGADO, borderRadius: 10, boxSizing: 'border-box', maxWidth: '100%', overflowX: 'auto', scrollbarWidth: 'none' }
const aba = (on: boolean, size: 'sm' | 'md' = 'md'): React.CSSProperties => ({
  display: 'flex', alignItems: 'center', gap: 7, flex: 'none', whiteSpace: 'nowrap', cursor: 'pointer', height: size === 'sm' ? 26 : 30,
  padding: size === 'sm' ? '0 10px' : '0 12px', borderRadius: 8, border: 'none', fontSize: 13, fontFamily: 'inherit', fontWeight: 500,
  color: on ? T.text.primary : T.text.secondary, background: on ? '#fff' : 'transparent', boxShadow: on ? T.shadow.md : 'none', transition: 'background .2s, color .2s',
})

// ── SegmentedControl — Hoje/Semana/Mês, Dia/Semana/Mês ───────────────────────

export function SegmentedControl<V extends string>({ options, value, onChange, stretch, size = 'md', style }: {
  options: Array<V | { value: V; label: React.ReactNode }>
  value: V
  onChange: (v: V) => void
  stretch?: boolean
  size?: 'sm' | 'md'
  style?: React.CSSProperties
}) {
  return (
    <div role="group" className="c360-abas" style={{ ...trilho, width: stretch ? '100%' : 'fit-content', ...style }}>
      {options.map((o) => {
        const v = (typeof o === 'string' ? o : o.value) as V
        const l = typeof o === 'string' ? o : o.label
        return <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} style={{ ...aba(v === value, size), flex: stretch ? 1 : 'none', justifyContent: 'center' }}>{l}</button>
      })}
    </div>
  )
}

// ── Switch / Checkbox / Chip ─────────────────────────────────────────────────

export function Switch({ checked, onChange, label, descricao, disabled }: {
  checked: boolean
  onChange: (v: boolean) => void
  label?: React.ReactNode
  descricao?: React.ReactNode
  disabled?: boolean
}) {
  const t = (
    <button type="button" role="switch" aria-checked={checked} aria-label={typeof label === 'string' ? label : undefined} disabled={disabled} onClick={() => onChange(!checked)} style={{
      width: 36, height: 20, borderRadius: 99, border: 'none', padding: 0, flexShrink: 0, position: 'relative',
      background: checked ? T.brand.primary : '#D9DDE2', cursor: disabled ? 'not-allowed' : 'pointer',
      transition: 'background .2s', opacity: disabled ? 0.5 : 1,
    }}>
      <span style={{
        position: 'absolute', top: 2, left: checked ? 18 : 2, width: 16, height: 16, borderRadius: '50%',
        background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,.2)', transition: 'left .2s',
      }} />
    </button>
  )
  if (!label) return t
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 13.5, fontWeight: 500, color: T.text.primary }}>{label}</span>
        {descricao && <span style={{ fontSize: 12.5, color: T.text.quaternary, lineHeight: 1.45 }}>{descricao}</span>}
      </div>
      {t}
    </div>
  )
}

export function Checkbox({ checked, onChange, label, rotulo, color = T.brand.primary }: {
  checked: boolean
  onChange: (v: boolean) => void
  label?: React.ReactNode
  /** Nome para o leitor de tela quando não há texto ao lado. */
  rotulo?: string
  color?: string
}) {
  return (
    <label style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer', fontSize: 13, color: T.text.strong }}>
      {/* O campo de verdade fica por cima do desenho, invisível: teclado e leitor de tela usam ele */}
      <input type="checkbox" className="c360-caixa" checked={checked} aria-label={rotulo} onChange={e => onChange(e.target.checked)} />
      <span aria-hidden style={{
        width: 16, height: 16, borderRadius: 5, flexShrink: 0, display: 'grid', placeItems: 'center', boxSizing: 'border-box',
        background: checked ? color : '#fff', border: `1.5px solid ${checked ? color : '#C3C9D1'}`, color: '#fff',
        transition: 'background .15s, border-color .15s',
      }}>{checked && <Check size={11} strokeWidth={3} />}</span>
      {label && <span>{label}</span>}
    </label>
  )
}

export function Chip({ ativo, onClick, children, icon, style }: {
  ativo?: boolean
  onClick?: () => void
  children: React.ReactNode
  icon?: LucideIcon
  style?: React.CSSProperties
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={ativo} style={{
      display: 'inline-flex', alignItems: 'center', gap: 7, height: 34, padding: '0 12px', borderRadius: 10,
      fontSize: 13, fontWeight: 500, fontFamily: 'inherit', cursor: 'pointer', whiteSpace: 'nowrap',
      border: `1px solid ${ativo ? T.brand.primary : 'rgba(20,30,50,0.10)'}`,
      background: ativo ? T.brand.primarySubtle : '#fff', color: ativo ? T.brand.primaryDark : T.text.primary,
      transition: 'background .2s, border-color .2s, color .2s', ...style,
    }}>
      {icon && <Icon icon={icon} size={16} />}
      {children}
    </button>
  )
}

// ── ProgressBar ──────────────────────────────────────────────────────────────

export function ProgressBar({ valor, cor = T.brand.primary, altura = 6, trilho = 'rgba(20,30,50,0.07)' }: {
  valor: number // 0–100
  cor?: string
  altura?: number
  trilho?: string
}) {
  return (
    <div style={{ height: altura, borderRadius: 99, background: trilho, overflow: 'hidden' }}>
      <div style={{ width: `${Math.max(0, Math.min(100, valor))}%`, height: '100%', background: cor, borderRadius: 99, transition: 'width .4s' }} />
    </div>
  )
}

// ── Avatar — iniciais em tint ───────────────────────────────────────────────

export function Avatar({ nome, iniciais, size = 36, forma = 'circle', tom = 'purple', src }: {
  nome?: string
  iniciais?: string
  size?: number
  forma?: 'circle' | 'square'
  tom?: 'purple' | 'pink' | 'blue' | 'green' | 'dark'
  src?: string | null
}) {
  const ini = iniciais || (nome || '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase()
  const P = tom === 'dark' ? ['#fff', T.night[800]] : ['#465061', '#EBEEF2'] // iniciais sempre neutras
  const radius = forma === 'square' ? Math.round(size * 0.3) : '50%'
  if (src) return <img src={src} alt="" style={{ width: size, height: size, borderRadius: radius, objectFit: 'cover', flexShrink: 0 }} />
  return (
    <span style={{
      width: size, height: size, borderRadius: radius, background: P[1], color: P[0], flexShrink: 0,
      display: 'inline-grid', placeItems: 'center', fontSize: Math.max(10.5, Math.round(size * 0.38 * 2) / 2), fontWeight: 600,
    }}>{ini}</span>
  )
}

// ── Overline: rótulo de seção ────────────────────────────────────────────────

export function Overline({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <div style={{ fontSize: 12.5, fontWeight: 400, color: T.text.tertiary, ...style }}>{children}</div>
}

// ── PageHeader ──────────────────────────────────────────────────────────────
// Título, descrição e ações vão para o cabeçalho do app (components/Topbar.tsx).

export function PageHeader({ titulo, descricao, acao }: {
  titulo: string
  descricao?: string
  acao?: React.ReactNode
}) {
  usePageHeader(titulo, descricao)
  const alvo = useAcoesDoCabecalho()
  if (!acao || !alvo) return null
  return createPortal(acao, alvo)
}

/** Põe botões no cabeçalho do app sem mexer no título da página. */
export function AcoesDoCabecalho({ children }: { children: React.ReactNode }) {
  const alvo = useAcoesDoCabecalho()
  return alvo ? createPortal(children, alvo) : null
}

// ── Tabs: mesmas abas do filtro, para trocar de seção ────────────────────────

export function Tabs({ tabs, ativa, onChange, style }: {
  tabs: { id: string; label: string; icon?: React.ReactNode }[]
  ativa: string
  onChange: (id: string) => void
  style?: React.CSSProperties
}) {
  return (
    <div role="tablist" className="c360-abas" style={{ ...trilho, width: 'fit-content', marginBottom: 16, ...style }}>
      {tabs.map(t => (
        <button key={t.id} type="button" role="tab" aria-selected={t.id === ativa} onClick={() => onChange(t.id)} style={aba(t.id === ativa)}>
          {t.icon && <span style={{ display: 'inline-grid', color: t.id === ativa ? T.brand.primary : ICONE }}>{t.icon}</span>}
          {t.label}
        </button>
      ))}
    </div>
  )
}

// ── EmptyState ──────────────────────────────────────────────────────────────
// `icon` aceita um ícone Lucide (recomendado) ou um nó React (legado).

export function EmptyState({ icon, titulo, descricao, acao }: {
  icon?: LucideIcon | React.ReactNode
  titulo: string
  descricao?: string
  acao?: React.ReactNode
}) {
  const ehLucide = typeof icon === 'function' || (typeof icon === 'object' && icon !== null && 'render' in (icon as any))
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      padding: '40px 20px', textAlign: 'center', gap: 8,
    }}>
      {icon ? <span style={{ color: ICONE, display: 'grid', placeItems: 'center', marginBottom: 4 }}>{ehLucide ? <Icon icon={icon as LucideIcon} size={26} /> : (icon as React.ReactNode)}</span> : null}
      <p style={{ fontSize: 15, fontWeight: 600, color: T.text.primary, margin: 0 }}>{titulo}</p>
      {descricao && <p style={{ fontSize: 13.5, color: T.text.secondary, margin: 0, maxWidth: 360 }}>{descricao}</p>}
      {acao && <div style={{ marginTop: 8 }}>{acao}</div>}
    </div>
  )
}

// ── KpiCard: rótulo, número e variação ───────────────────────────────────────

export function KpiCard({ label, valor, delta, tendencia = 'up', comparacao = 'vs. mês anterior', icon, carregando }: {
  label: string
  valor: React.ReactNode
  delta?: string
  tendencia?: 'up' | 'down' | 'flat'
  comparacao?: string
  icon: LucideIcon
  cor?: string
  carregando?: boolean
}) {
  const TR = { up: [T.status.success, ArrowUpRight], down: [T.status.danger, ArrowDownRight], flat: [T.text.tertiary, Minus] }[tendencia] as [string, LucideIcon]
  return (
    <div style={{ flex: '1 1 170px', minWidth: 0, background: '#fff', borderRadius: 16, padding: '16px 20px', border: `1px solid ${T.border.default}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 12.5, color: T.text.secondary }}>{label}</span>
        <Icon icon={icon} size={18} color={ICONE} />
      </div>
      {carregando ? (
        <>
          <div className="c360-skel" style={{ marginTop: 10, height: 26, width: '50%', borderRadius: 8 }} />
          <div className="c360-skel" style={{ marginTop: 8, height: 16, width: '70%', borderRadius: 6 }} />
        </>
      ) : (
        <>
          <div style={{ marginTop: 6, fontSize: 24, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.3, color: T.text.primary, fontVariantNumeric: 'tabular-nums' }}>{valor}</div>
          {delta !== undefined && (
            <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: T.text.tertiary }}>
              {delta !== '' && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: TR[0], fontWeight: 500 }}><Icon icon={TR[1]} size={14} />{delta}</span>}
              <span>{comparacao}</span>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ── MetricCard — KPI simples (legado; prefira KpiCard quando houver ícone) ────

export function MetricCard({ label, valor, delta, deltaTone, sublabel }: {
  label: string
  valor: string | number
  delta?: string
  deltaTone?: 'success' | 'danger' | 'neutral'
  sublabel?: string
}) {
  const deltaColor = deltaTone === 'success' ? T.status.success
    : deltaTone === 'danger' ? T.status.danger
    : T.text.quaternary
  return (
    <div style={{
      background: T.bg.card, border: `1px solid ${T.border.default}`,
      borderRadius: T.radius['2xl'], padding: '16px 20px',
    }}>
      <p style={{ fontSize: 12.5, color: T.text.secondary, margin: 0 }}>{label}</p>
      <p style={{ fontSize: 24, fontWeight: 600, letterSpacing: '-0.02em', color: T.text.primary, margin: '6px 0 0', lineHeight: 1.3, fontVariantNumeric: 'tabular-nums' }}>{valor}</p>
      {(delta || sublabel) && (
        <p style={{ fontSize: 12.5, color: deltaColor, margin: '6px 0 0' }}>
          {delta}{sublabel ? (delta ? ' · ' : '') + sublabel : ''}
        </p>
      )}
    </div>
  )
}

/** Esc fecha só a janela de cima; o foco entra na janela e volta para onde estava. */
const abertas: symbol[] = []
export function useJanela(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  const fechar = useRef(onClose); fechar.current = onClose
  useEffect(() => {
    const id = Symbol(); abertas.push(id)
    const antes = document.activeElement as HTMLElement | null
    if (ref.current && !ref.current.contains(antes)) ref.current.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || abertas[abertas.length - 1] !== id) return
      e.preventDefault(); fechar.current()
    }
    window.addEventListener('keydown', onKey)
    return () => { abertas.splice(abertas.indexOf(id), 1); window.removeEventListener('keydown', onKey); antes?.focus?.({ preventScroll: true }) }
  }, [])
  return ref
}

// ── Modal / Drawer ──────────────────────────────────────────────────────────

export function Modal({ titulo, children, onClose, largura = 480, rodape }: {
  titulo?: string
  children: React.ReactNode
  onClose: () => void
  largura?: number
  rodape?: React.ReactNode
}) {
  const ref = useJanela(onClose)
  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
      style={{
        position: 'fixed', inset: 0, background: T.bg.overlay, zIndex: 200,
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
      }}
    >
      <div ref={ref} role="dialog" aria-modal="true" aria-label={titulo} tabIndex={-1} style={{
        outline: 'none', background: T.bg.card, borderRadius: T.radius['3xl'], width: `min(${largura}px, 100%)`,
        maxHeight: 'calc(100vh - 40px)', overflowY: 'auto', boxShadow: T.shadow.modal,
      }}>
        {titulo && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '18px 20px 14px' }}>
            <h2 style={{ flex: 1, fontSize: 17, fontWeight: 600, letterSpacing: '-0.022em', color: T.text.primary, margin: 0 }}>{titulo}</h2>
            <IconButton icon={X} size={32} onClick={onClose} aria-label="Fechar" />
          </div>
        )}
        <div style={{ padding: titulo ? '0 20px 20px' : 22 }}>
          {children}
          {rodape && <ModalAcoes>{rodape}</ModalAcoes>}
        </div>
      </div>
    </div>
  )
}

export function ModalAcoes({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 18 }}>
      {children}
    </div>
  )
}

export function Drawer({ titulo, children, onClose, largura = 440, rodape }: {
  titulo?: React.ReactNode
  children: React.ReactNode
  onClose: () => void
  largura?: number
  rodape?: React.ReactNode
}) {
  const ref = useJanela(onClose)
  return (
    <div onClick={(e) => { if (e.target === e.currentTarget) onClose() }} style={{
      position: 'fixed', inset: 0, background: T.bg.overlay, zIndex: 200, display: 'flex', justifyContent: 'flex-end', padding: 8,
    }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={typeof titulo === 'string' ? titulo : undefined} tabIndex={-1} style={{
        outline: 'none', width: `min(${largura}px, calc(100vw - 24px))`, height: '100%', background: '#fff', borderRadius: T.radius['3xl'],
        boxShadow: T.shadow.modal, display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '18px 20px 14px', borderBottom: `1px solid ${T.border.muted}` }}>
          <div style={{ flex: 1, minWidth: 0, fontSize: 17, fontWeight: 600, letterSpacing: '-0.022em' }}>{titulo}</div>
          <IconButton icon={X} size={32} onClick={onClose} aria-label="Fechar" />
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>{children}</div>
        {rodape && <div style={{ padding: '14px 20px', borderTop: `1px solid ${T.border.muted}`, display: 'flex', gap: 8, justifyContent: 'flex-end' }}>{rodape}</div>}
      </div>
    </div>
  )
}
