import { describe, expect, it } from 'vitest'
import { trechosDaResposta } from '../texto-assistente'

describe('trechosDaResposta', () => {
  it('separa o negrito do texto comum', () => {
    expect(trechosDaResposta('Meta de **140/90 mmHg** no idoso')).toEqual([
      { texto: 'Meta de ' }, { texto: '140/90 mmHg', forte: true }, { texto: ' no idoso' },
    ])
  })
  it('trata títulos e linhas de apoio, e guarda as quebras de linha', () => {
    expect(trechosDaResposta('## Conduta\n_Exemplo._')).toEqual([
      { texto: 'Conduta', forte: true }, { texto: '\n' }, { texto: 'Exemplo.', apoio: true },
    ])
  })
  it('não perde texto com marcação incompleta, como durante a digitação da resposta', () => {
    expect(trechosDaResposta('Dose de **500').map(t => t.texto).join('')).toBe('Dose de **500')
    expect(trechosDaResposta('campo_um e campo_dois').map(t => t.texto).join('')).toBe('campo_um e campo_dois')
  })
})
