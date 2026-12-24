/** O que foi dito na consulta vira rascunho: nada inventado, nada escondido. */
import { describe, expect, it } from 'vitest'
import { comRetencao, faltaEmitir, itensDaReceita, receitaComAlergia, separarDitos } from '../consulta/ditos'

describe('o que a IA ouviu vira rascunho', () => {
  it('dose, uso e duração não ditos ficam marcados, nunca preenchidos', () => {
    const { receita } = separarDitos({ medicamentos: [{ nome: 'Paracetamol', dose: '', uso: 'se tiver dor', duracao: 'não mencionado' }] })
    expect(receita).toBe('Paracetamol: se tiver dor (confira: não foi dito dose, duração)')
    expect(itensDaReceita(receita)).toEqual([{ nome: 'Paracetamol', posologia: 'se tiver dor' }])   // o aviso não vai na receita
  })
  it('sem nada dito, não há receita, atestado nem exame', () => {
    for (const p of [{}, { medicamentos: [], atestado_dias: null, exames: [] }, { medicamentos: 'x', atestado_dias: 'alguns', exames: 'y' }, { medicamentos: [null, {}], atestado_dias: 0, exames: [null] }]) {
      expect(separarDitos(p as any)).toEqual({ receita: null, ditos: { atestado_dias: null, exames: [] } })
    }
  })
  it('dias do atestado só valem de 1 a 90, inteiros', () => {
    expect([3, '3', 90, 91, -1, 2.5].map(d => separarDitos({ atestado_dias: d }).ditos.atestado_dias)).toEqual([3, 3, 90, null, null, null])
  })
  it('o texto editado à mão também vira itens', () => {
    expect(itensDaReceita('1) Amoxicilina 500 mg: 1 cápsula de 8/8h\n\n- Soro fisiológico\n')).toEqual([{ nome: 'Amoxicilina 500 mg', posologia: '1 cápsula de 8/8h' }, { nome: 'Soro fisiológico', posologia: '' }])
  })
})

describe('depois de emitir', () => {
  it('corrigir uma linha leva só ela, não a receita toda de novo', () => {
    const emitidos = itensDaReceita('Amoxicilina 500 mg: 8/8h\nParacetamol 750 mg: se dor')
    expect(faltaEmitir('Amoxicilina 500 mg: 8/8h\nParacetamol 750 mg: se dor', emitidos)).toEqual([])
    expect(faltaEmitir('Amoxicilina 500 mg:  8/8h\nParacetamol 750 mg: se dor, por 3 dias', emitidos)).toEqual([{ nome: 'Paracetamol 750 mg', posologia: 'se dor, por 3 dias' }])
  })
})

describe('receita com retenção', () => {
  it('aponta antibiótico e controlado, e não os comuns', () => {
    expect(comRetencao('Amoxicilina 500 mg: 8/8h\nParacetamol 750 mg: se dor\nAzitromicina 500 mg: 1 ao dia\nClonazepam 2 mg: à noite')).toEqual(['Amoxicilina 500 mg', 'Azitromicina 500 mg', 'Clonazepam 2 mg'])
    expect(comRetencao('Ibuprofeno 400 mg\nLosartana 50 mg\nOmeprazol 20 mg\nDipirona 1 g\nCefaliv\nCiclobenzaprina 10 mg')).toEqual([])
    expect(comRetencao('Cefalexina 500 mg\nCiprofloxacino 500 mg\nDoxiciclina 100 mg\nSertralina 50 mg\nEritromicina')).toHaveLength(5)
  })
})

describe('alergia', () => {
  it('avisa pelo nome e por marcas e famílias conhecidas', () => {
    expect(receitaComAlergia('Dipirona 500 mg: se dor', ['dipirona'])).toEqual([{ remedio: 'Dipirona 500 mg', alergia: 'dipirona' }])
    expect(receitaComAlergia('Dorflex: 1 comprimido', ['Alergia a Dipirona'])).toHaveLength(1)
    expect(receitaComAlergia('Amoxicilina 500 mg: 8/8h', ['Penicilina'])).toHaveLength(1)
  })
  it('não acusa o que não tem relação', () => {
    expect(receitaComAlergia('Paracetamol 750 mg: se dor', ['dipirona', 'poeira'])).toEqual([])
    expect(receitaComAlergia(null, ['dipirona'])).toEqual([])
  })
})
