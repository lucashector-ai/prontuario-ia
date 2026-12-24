import { describe, expect, it } from 'vitest'
import {
  bloqueiosDoDia, calcularColunas, colunasDaSemana, diasDaSemana, ehAniversario, faltaConfirmar, gradeDoMes,
  nomeCurto, ordenarEspera, resumoPreferencias, sinalDeConfirmacao, tituloIntervalo,
} from '@/components/agenda/comum'
import { dataLocal, gerarConvite, porPeriodo } from '@/components/agenda-publica/convite'

const em = (dia: number, h = 0, m = 0) => new Date(2026, 11, dia, h, m) // dezembro de 2026
const ag = (id: string, d: Date, x: any = {}) => ({ id, data_hora: d.toISOString(), duracao: 30, status: 'agendado', ...x })

describe('colunas da semana', () => {
  const dias = diasDaSemana(em(23)) // segunda 21 a domingo 27
  const nums = (l: Date[]) => l.map(d => d.getDate())

  it('esconde o fim de semana sem uso', () => {
    expect(nums(colunasDaSemana(dias, [ag('a', em(22, 9))], em(23), em(23), null))).toEqual([21, 22, 23, 24, 25])
  })
  it('mostra o sábado quando a clínica costuma atender nele', () => {
    expect(nums(colunasDaSemana(dias, [ag('a', em(19, 9))], em(23), em(23), null))).toContain(26)
  })
  it('nunca some com um dia que tem consulta, mesmo com o fim de semana desligado', () => {
    expect(nums(colunasDaSemana(dias, [ag('a', em(27, 9))], em(23), em(23), false))).toEqual([21, 22, 23, 24, 25, 27])
  })
  it('mostra tudo quando ligado', () => {
    expect(colunasDaSemana(dias, [], em(23), em(23), true)).toHaveLength(7)
  })
})

describe('grade', () => {
  it('divide a coluna só entre consultas que se sobrepõem', () => {
    const r = calcularColunas([ag('a', em(23, 9)), ag('b', em(23, 9, 15)), ag('c', em(23, 10))])
    expect(r.map(x => [x.ag.id, x.l, x.L])).toEqual([['a', 0, 2], ['b', 1, 2], ['c', 0, 1]])
  })
  it('mês começa na segunda e cobre todos os dias', () => {
    const g = gradeDoMes(em(1))
    expect(g[0].getDay()).toBe(1)
    expect(g.length % 7).toBe(0)
    expect(g.filter(d => d.getMonth() === 11)).toHaveLength(31)
  })
})

describe('bloqueios do dia', () => {
  it('traz o bloqueio semanal para a data, só nos dias escolhidos e depois do início', () => {
    const b = { id: 'b', recorrente: true, dias_semana: '1,3', data_inicio: em(16, 12).toISOString(), data_fim: em(16, 13).toISOString() }
    expect(new Date(bloqueiosDoDia([b], em(23))[0].data_inicio).getTime()).toBe(em(23, 12).getTime())
    expect(bloqueiosDoDia([b], em(22))).toEqual([])
    expect(bloqueiosDoDia([b], em(9))).toEqual([])
  })
  it('corta o período de vários dias no trecho do dia', () => {
    const b = { id: 'f', data_inicio: em(22, 14).toISOString(), data_fim: em(24, 10).toISOString() }
    const meio = bloqueiosDoDia([b], em(23))[0]
    expect(new Date(meio.data_inicio).getHours()).toBe(0)
    expect(new Date(meio.data_fim).getHours()).toBe(23)
    expect(bloqueiosDoDia([b], em(25))).toEqual([])
  })
})

describe('confirmação de presença', () => {
  const agora = em(23, 8)
  it('confirmada à mão vence a resposta antiga', () => {
    expect(sinalDeConfirmacao(ag('a', em(24, 9), { status: 'confirmado', confirmacao_24h_status: 'nao_confirmado' }), agora)?.tom).toBe('ok')
  })
  it('avisa quando faltam menos de 6 horas', () => {
    expect(sinalDeConfirmacao(ag('a', em(23, 12)), agora)?.tom).toBe('atencao')
    expect(sinalDeConfirmacao(ag('a', em(23, 18)), agora)).toBeNull()
  })
  it('lista até amanhã, mais os de risco em 3 dias, do maior risco para o menor', () => {
    const riscos = new Map<string, any>([['longe', { nivel: 'alto', pontos: 9 }], ['hoje', { nivel: 'baixo', pontos: 1 }], ['calmo', { nivel: 'baixo', pontos: 0 }]])
    const l = [ag('hoje', em(23, 15)), ag('passou', em(23, 7)), ag('longe', em(25, 15)), ag('calmo', em(25, 16)), ag('ok', em(24, 9), { status: 'confirmado' })]
    expect(faltaConfirmar(l, riscos, agora).map(a => a.id)).toEqual(['longe', 'hoje'])
  })
})

describe('textos e listas', () => {
  it('título do período', () => {
    expect(tituloIntervalo('semana', [em(21), em(25)])).toBe('21 a 25 de dezembro')
    expect(tituloIntervalo('semana', [em(28), new Date(2027, 0, 1)])).toBe('28 de dezembro a 1 de janeiro')
    expect(tituloIntervalo('dia', [em(23)])).toBe('Quarta, 23 de dezembro')
  })
  it('aniversário não volta um dia por causa do fuso', () => {
    expect(ehAniversario('1980-12-23', em(23))).toBe(true)
    expect(ehAniversario('1980-12-23', em(22))).toBe(false)
    expect(ehAniversario(null, em(22))).toBe(false)
  })
  it('espera: prioridade e depois ordem de chegada', () => {
    const l = [{ id: 1, prioridade: 0, criado_em: '2026-12-01' }, { id: 2, prioridade: 2, criado_em: '2026-12-03' }, { id: 3, prioridade: 2, criado_em: '2026-12-02' }]
    expect(ordenarEspera(l).map(x => x.id)).toEqual([3, 2, 1])
  })
  it('resume as preferências e encurta o nome', () => {
    expect(resumoPreferencias({ tipo: 'retorno', preferencia_dias: [3, 1], preferencia_periodo: 'qualquer' })).toBe('Retorno, seg e qua')
    expect(nomeCurto('Dra. Helena Duarte')).toBe('Dra. Helena')
    expect(nomeCurto('Paulo Souza')).toBe('Paulo')
  })
})

describe('página pública', () => {
  it('usa o dia local mesmo tarde da noite', () => {
    expect(dataLocal(em(23, 22, 30))).toBe('2026-12-23')
  })
  it('separa os horários por período e esconde os vazios', () => {
    expect(porPeriodo(['08:00', '11:30', '12:00', '17:30'])).toEqual([
      { nome: 'Manhã', horarios: ['08:00', '11:30'] }, { nome: 'Tarde', horarios: ['12:00', '17:30'] },
    ])
  })
  it('gera o convite com início, fim e texto escapado', () => {
    const inicio = new Date(Date.UTC(2026, 11, 28, 12, 0))
    const ics = gerarConvite({ inicio, duracaoMin: 45, titulo: 'Consulta, retorno', descricao: 'a\nb' })
    expect(ics).toContain('DTSTART:20261228T120000Z\r\nDTEND:20261228T124500Z')
    expect(ics).toContain('SUMMARY:Consulta\\, retorno')
    expect(ics).toContain('DESCRIPTION:a\\nb')
  })
})
