import { describe, expect, it } from 'vitest'
import { autorDe, foraDaJanela24h, telefoneLegivel } from '../../app/chat/tipos'

const AGORA = new Date('2026-03-10T12:00:00Z').getTime()
const ha = (h: number) => new Date(AGORA - h * 3600e3).toISOString()

describe('mensagens', () => {
  it('avisa quando o contato não escreve há mais de 24 horas', () => {
    expect(foraDaJanela24h([], AGORA)).toBe(false)
    expect(foraDaJanela24h([{ tipo: 'recebida', criado_em: ha(23) }, { tipo: 'enviada', criado_em: ha(1) }], AGORA)).toBe(false)
    expect(foraDaJanela24h([{ tipo: 'recebida', criado_em: ha(25) }, { tipo: 'enviada', criado_em: ha(1) }], AGORA)).toBe(true)
    expect(foraDaJanela24h([{ tipo: 'enviada', criado_em: ha(1) }], AGORA)).toBe(true) // nunca escreveu
  })
  it('mostra o telefone do jeito que se lê', () => {
    expect(telefoneLegivel('5511900001001')).toBe('(11) 90000-1001')
    expect(telefoneLegivel('351912345678')).toBe('+351912345678')
  })
  it('diz quem escreveu', () => {
    expect(autorDe({ tipo: 'recebida' })).toBeNull()
    expect(autorDe({ tipo: 'enviada', metadata: { ia: true } })).toBe('Sofia')
    expect(autorDe({ tipo: 'enviada', metadata: { remetente: 'Ana' } }, 'Ana')).toBe('Você')
    expect(autorDe({ tipo: 'enviada' })).toBe('Clínica')
  })
})
