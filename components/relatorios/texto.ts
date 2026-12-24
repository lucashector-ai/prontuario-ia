/** Frases de comparação dos números: "15% abaixo do mês anterior", "0,5 ponto acima do ano anterior". */
import type { PeriodoId } from '@/lib/relatorios/periodo'

/** Com o que se compara, nas duas regências: "do mês anterior" e "ao mês anterior". */
export type Base = { de: string; a: string }
const m = (nome: string): Base => ({ de: `do ${nome}`, a: `ao ${nome}` })
const f = (nome: string): Base => ({ de: `da ${nome}`, a: `à ${nome}` })

export const baseDoPeriodo = (p: PeriodoId): Base =>
  p === 'mes' || p === 'mes_passado' ? m('mês anterior')
    : p === '3m' ? { de: 'dos 3 meses anteriores', a: 'aos 3 meses anteriores' }
    : p === 'ano' ? m('ano anterior') : m('período anterior')

export const baseDaEvolucao = (p: 'hoje' | 'semana' | 'mes' | 'ano', anoPassado: boolean): Base =>
  anoPassado ? m('mesmo período do ano passado')
    : p === 'hoje' ? m('dia anterior') : p === 'semana' ? f('semana anterior') : p === 'mes' ? m('mês anterior') : m('ano anterior')

export function textoVariacao(v: { delta: string; sinal: number } | null | undefined, base: Base) {
  if (!v) return 'Sem dados para comparar'
  if (v.delta === 'novo') return 'Sem registros no período anterior'
  if (v.sinal === 0) return `Igual ${base.a}`
  const valor = v.delta.includes('p.p.') ? v.delta.replace(/^([\d,]+) p\.p\.$/, (_, n) => `${n.replace(/,0$/, '')} ${Number(n.replace(',', '.')) < 2 ? 'ponto' : 'pontos'}`) : v.delta
  return `${valor} ${v.sinal > 0 ? 'acima' : 'abaixo'} ${base.de}`
}
