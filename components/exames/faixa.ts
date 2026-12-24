/**
 * Posição de um resultado dentro da faixa de referência, para a barra da tabela de exames.
 * Só devolve algo quando dá para ler os números com segurança; na dúvida, a tela mostra só o texto.
 */
export type Faixa = { ini: number; fim: number; ponto: number; dentro: boolean }

const NUM = /\d+(?:[.,]\d+)*/g
/** "6.800" e "150.000" são milhares; "13,8" e "0.9" são decimais. */
export function lerNumero(t: string): number | null {
  if (!t) return null
  let s = t
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

export function faixaDoExame(valor: string | null | undefined, referencia: string | null | undefined, status?: string | null): Faixa | null {
  const v = lerNumero(String(valor || '').match(NUM)?.[0] || '')
  // "10³/mm³" e "m²" não são limites: tira potências e unidades com número antes de ler
  const ref = String(referencia || '').replace(/[×x]?\s*10[³⁶^]\d*/g, '').replace(/\/\s*mm3/gi, '')
  const nums = (ref.match(NUM) || []).map(lerNumero).filter((n): n is number => n !== null)
  if (v === null || !nums.length || nums.length > 2 || /[<>]/.test(String(valor))) return null
  if (nums.length === 2 && /[<>≤≥]/.test(ref)) return null   // "< 5 (18 anos ou mais)": o segundo número não é limite
  let min: number | null = null, max: number | null = null
  if (nums.length === 2) [min, max] = nums
  else if (/<|≤|até|inferior|menor|abaixo/i.test(ref)) max = nums[0]
  else if (/>|≥|acima|superior|maior|a partir/i.test(ref)) min = nums[0]
  else return null
  if (min !== null && max !== null && min >= max) return null
  const de = min !== null && max !== null ? Math.max(0, min - (max - min) * .5) : 0
  const ate = min !== null && max !== null ? max + (max - min) * .5 : max !== null ? max * 1.5 : min! * 2
  if (ate <= de) return null
  const pct = (n: number) => Math.min(100, Math.max(0, ((n - de) / (ate - de)) * 100))
  const dentro = (min === null || v >= min) && (max === null || v <= max)
  // A conta não bate com a leitura da IA: melhor não desenhar do que mostrar uma posição errada
  if (status && dentro !== (status === 'normal')) return null
  return { ini: pct(min ?? de), fim: pct(max ?? ate), ponto: Math.min(98, Math.max(2, pct(v))), dentro }
}
