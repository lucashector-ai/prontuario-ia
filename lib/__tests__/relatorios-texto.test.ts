import { describe, expect, it } from 'vitest'
import { baseDaEvolucao, baseDoPeriodo, textoVariacao } from '@/components/relatorios/texto'

describe('frase de comparação dos relatórios', () => {
  const mes = baseDoPeriodo('mes')
  it('diz acima ou abaixo por extenso', () => {
    expect(textoVariacao({ delta: '15%', sinal: -1 }, mes)).toBe('15% abaixo do mês anterior')
    expect(textoVariacao({ delta: '8%', sinal: 1 }, baseDaEvolucao('semana', false))).toBe('8% acima da semana anterior')
  })
  it('usa pontos quando a conta é entre porcentagens', () => {
    expect(textoVariacao({ delta: '0,5 p.p.', sinal: 1 }, mes)).toBe('0,5 ponto acima do mês anterior')
    expect(textoVariacao({ delta: '2,0 p.p.', sinal: -1 }, mes)).toBe('2 pontos abaixo do mês anterior')
  })
  it('não inventa comparação quando falta base', () => {
    expect(textoVariacao(null, mes)).toBe('Sem dados para comparar')
    expect(textoVariacao({ delta: 'novo', sinal: 1 }, mes)).toBe('Sem registros no período anterior')
    expect(textoVariacao({ delta: '0%', sinal: 0 }, baseDaEvolucao('hoje', false))).toBe('Igual ao dia anterior')
  })
})
