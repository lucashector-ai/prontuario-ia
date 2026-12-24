import { forwardRef } from 'react'
import type { LucideIcon, LucideProps } from 'lucide-react'

type Desenho = React.ComponentType<any>

/**
 * Embrulha um ícone Solar com a mesma interface dos ícones do Lucide (size, color, fill…).
 * Contorno em repouso; com `fill` (item ativo) usa a versão preenchida em dois tons.
 */
export function solar(Linha: Desenho, Ativo: Desenho): LucideIcon {
  const I = forwardRef<SVGSVGElement, LucideProps>(function IconeSolar({ size = 24, color, fill, fillOpacity: _f, strokeWidth: _s, absoluteStrokeWidth: _a, style, ...props }, ref) {
    const D = fill && fill !== 'none' ? Ativo : Linha
    return <D ref={ref} size={size} color={color} strokeWidth={1.6} {...props} style={{ flexShrink: 0, ...style }} />
  })
  return I as unknown as LucideIcon
}

// O microfone é simplificado e o avião de envio não existe com o mesmo desenho na biblioteca (ver DESIGN.md)
type Desenhado = { size?: number | string; color?: string; strokeWidth?: number }
const svg = (size: number | string | undefined, color?: string) =>
  ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', color: color ?? 'currentColor', 'aria-hidden': true } as const)

const MicLinha = forwardRef<SVGSVGElement, Desenhado>(({ size, color, strokeWidth = 1.6, ...p }, ref) => (
  <svg ref={ref} {...svg(size, color)} {...p}>
    <g stroke="currentColor" strokeLinecap="round" strokeWidth={strokeWidth}><rect x="7.5" y="2.5" width="9" height="13" rx="4.5" /><path d="M4 11a8 8 0 0 0 16 0M12 19v2.5" /></g>
  </svg>
))
MicLinha.displayName = 'MicLinha'
const MicAtivo = forwardRef<SVGSVGElement, Desenhado>(({ size, color, strokeWidth = 1.6, ...p }, ref) => (
  <svg ref={ref} {...svg(size, color)} {...p}>
    <rect x="7" y="2" width="10" height="14" rx="5" fill="currentColor" opacity=".5" />
    <path d="M4 11a8 8 0 0 0 16 0M12 19v2.5" stroke="currentColor" strokeLinecap="round" strokeWidth={strokeWidth} />
  </svg>
))
MicAtivo.displayName = 'MicAtivo'
const AviaoLinha = forwardRef<SVGSVGElement, Desenhado>(({ size, color, strokeWidth = 1.6, ...p }, ref) => (
  <svg ref={ref} {...svg(size, color)} {...p}>
    <path stroke="currentColor" strokeWidth={strokeWidth} d="m18.636 15.67l1.716-5.15c1.5-4.498 2.25-6.747 1.062-7.934s-3.436-.438-7.935 1.062L8.33 5.364C4.7 6.574 2.885 7.18 2.37 8.067a2.72 2.72 0 0 0 0 2.73c.515.888 2.33 1.493 5.96 2.704c.584.194.875.291 1.119.454c.236.158.439.361.597.597c.163.244.26.535.454 1.118c1.21 3.63 1.816 5.446 2.703 5.962a2.72 2.72 0 0 0 2.731 0c.887-.516 1.492-2.331 2.703-5.962Z" />
    <path fill="currentColor" d="M16.212 8.848a.75.75 0 0 0-1.055-1.066zm-5.55 5.488l5.55-5.488l-1.055-1.066l-5.55 5.488z" />
  </svg>
))
AviaoLinha.displayName = 'AviaoLinha'
const AviaoAtivo = forwardRef<SVGSVGElement, Desenhado>(({ size, color, strokeWidth: _s, ...p }, ref) => (
  <svg ref={ref} {...svg(size, color)} {...p}>
    <path fill="currentColor" d="m16.245 7.76l5.172-5.171l-.003-.003c-1.187-1.187-3.436-.438-7.935 1.062L8.33 5.364C4.7 6.574 2.885 7.18 2.37 8.067a2.72 2.72 0 0 0 0 2.73c.515.888 2.33 1.493 5.96 2.704c.45.15.957.042 1.294-.291l5.506-5.455a.79.79 0 0 1 1.116.005" />
    <path fill="currentColor" opacity=".5" d="m18.635 15.67l1.717-5.15c1.498-4.495 2.248-6.744 1.064-7.932l-5.172 5.171a.79.79 0 0 1-.005 1.117l-5.416 5.367a1.4 1.4 0 0 0-.324 1.426c1.21 3.631 1.815 5.446 2.703 5.962a2.71 2.71 0 0 0 2.73 0c.888-.516 1.493-2.33 2.703-5.962" />
  </svg>
))
AviaoAtivo.displayName = 'AviaoAtivo'

export const Microfone = solar(MicLinha, MicAtivo)
export const Aviao = solar(AviaoLinha, AviaoAtivo)
