import { describe, expect, it } from 'vitest'
import { ABAS_CLINICA, abaDaClinica } from '@/components/minha-clinica/abas'

describe('abaDaClinica', () => {
  it('abre cada parte da Clínica pelo endereço', () => {
    for (const a of ABAS_CLINICA) expect(abaDaClinica(a.id)).toBe(a.id)
  })
  it('sem parte, ou com uma que não existe, abre a visão geral', () => {
    expect(abaDaClinica(null)).toBe('visao')
    expect(abaDaClinica('inexistente')).toBe('visao')
  })
})
