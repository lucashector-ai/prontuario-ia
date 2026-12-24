import { describe, expect, it, vi } from 'vitest'
vi.mock('@/lib/supabase', () => ({ supabase: {} }))
import { CONFIG_DEFAULT, slotsLivres } from '../agenda-publica/slots'

const agora = new Date('2027-01-01T12:00:00Z')
const SEG = '2027-01-11'
const livres = (marcados: any[] = [], bloqueios: any[] = [], quando = agora) => slotsLivres(SEG, CONFIG_DEFAULT, { marcados, bloqueios }, quando)

describe('horários da agenda online', () => {
  it('respeita expediente, almoço e dia da semana', () => {
    expect(livres()[0]).toBe('09:00')
    expect(livres()).not.toContain('12:00')
    expect(livres().at(-1)).toBe('17:30')
    expect(slotsLivres('2027-01-10', CONFIG_DEFAULT, { marcados: [], bloqueios: [] }, agora)).toEqual([])
  })

  it('usa o horário de São Paulo e a duração da consulta marcada', () => {
    // 12:00 em UTC são 9:00 em São Paulo; uma hora de consulta ocupa dois horários
    const l = livres([{ data_hora: '2027-01-11T12:00:00Z', duracao: '60' }])
    expect(l).not.toContain('09:00'); expect(l).not.toContain('09:30'); expect(l).toContain('10:00')
  })

  it('não oferece horário bloqueado, avulso, de vários dias ou semanal', () => {
    expect(livres([], [{ data_inicio: '2027-01-11T17:00:00Z', data_fim: '2027-01-11T18:00:00Z' }])).not.toContain('14:00')
    expect(livres([], [{ data_inicio: '2027-01-08T03:00:00Z', data_fim: '2027-01-20T02:59:00Z' }])).toEqual([])
    const semanal = { recorrente: true, dias_semana: '1,3', data_inicio: '2027-01-04T13:00:00Z', data_fim: '2027-01-04T14:00:00Z' }
    expect(livres([], [semanal])).not.toContain('10:00')
    expect(livres([], [{ ...semanal, dias_semana: '2' }])).toContain('10:00')
    expect(livres([], [{ ...semanal, data_inicio: '2027-02-01T13:00:00Z', data_fim: '2027-02-01T14:00:00Z' }])).toContain('10:00')
  })

  it('respeita a antecedência mínima', () => {
    expect(livres([], [], new Date('2027-01-10T17:00:00Z'))[0]).toBe('14:00')
  })
})
