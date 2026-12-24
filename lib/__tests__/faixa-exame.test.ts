import { describe, expect, it } from 'vitest'
import { faixaDoExame, lerNumero } from '@/components/exames/faixa'

describe('faixa de referência do exame', () => {
  it('lê milhar e decimal no formato brasileiro', () => {
    expect(lerNumero('6.800')).toBe(6800)
    expect(lerNumero('13,8')).toBe(13.8)
    expect(lerNumero('0.9')).toBe(0.9)
    expect(lerNumero('1.250,5')).toBe(1250.5)
  })
  it('põe o resultado dentro ou fora da faixa', () => {
    const ok = faixaDoExame('13,8 g/dL', '12,0 – 16,0 g/dL', 'normal')!
    expect(ok.dentro).toBe(true)
    expect(ok.ponto).toBeGreaterThan(ok.ini); expect(ok.ponto).toBeLessThan(ok.fim)
    const alto = faixaDoExame('168 mg/dL', 'até 130 mg/dL', 'alterado')!
    expect(alto.dentro).toBe(false); expect(alto.ponto).toBeGreaterThan(alto.fim)
    expect(faixaDoExame('38 mg/dL', '> 40 mg/dL', 'alterado')!.dentro).toBe(false)
  })
  it('não desenha quando não dá para ter certeza', () => {
    expect(faixaDoExame('Negativo', 'Negativo', 'normal')).toBeNull()
    expect(faixaDoExame('5,8', 'Homens 4 a 6, mulheres 3 a 5', 'normal')).toBeNull()
    expect(faixaDoExame('200', '12 – 16', 'normal')).toBeNull()
  })
})
