import { describe, expect, it } from 'vitest'
import { montarDia, proximaPessoa, resumoLista, type AgendamentoDia } from '@/components/inicio/dia'

const AGORA = new Date('2026-12-23T17:00:00Z').getTime() // 14:00 em São Paulo
const ag = (id: string, hora: string, x: Partial<AgendamentoDia> = {}): AgendamentoDia => ({
  id, data_hora: `2026-12-23T${hora}:00Z`, tipo: 'consulta', status: 'agendado', motivo: null, meet_link: null, medico_id: 'm', pacientes: { id: 'p' + id, nome: 'Paciente ' + id }, ...x,
})
const at = (id: string, agendamento_id: string | null, status: string, x: any = {}) => ({
  id, agendamento_id, status, medico_id: 'm', prioridade: 'normal', horario_previsto: null, chegada_em: '2026-12-23T16:40:00Z', paciente: { id: 'p', nome: 'Encaixe' }, ...x,
}) as any

describe('Início: situação do dia', () => {
  it('a fila da recepção vale mais que o status da agenda', () => {
    const [l] = montarDia([ag('1', '17:00', { status: 'confirmado' })], [at('a', '1', 'aguardando')], AGORA)
    expect(l.situacao.texto).toBe('Na recepção')
  })
  it('marca falta com ação de remarcar e conta a concluída como atendida', () => {
    const [f, c] = montarDia([ag('1', '12:00', { status: 'faltou' }), ag('2', '13:00', { status: 'realizado' })], [], AGORA)
    expect([f.faltou, f.acao, c.atendido, c.grupo]).toEqual([true, 'remarcar', true, 'encerrada'])
  })
  it('quem não respondeu pode ser lembrado e quem passou do horário aparece como não chegou', () => {
    const [n, s] = montarDia([ag('1', '16:00'), ag('2', '19:00', { confirmacao_24h_enviada: true })], [], AGORA)
    expect([n.situacao.texto, s.situacao.texto, s.acao]).toEqual(['Não chegou', 'Sem resposta', 'lembrar'])
  })
  it('a próxima pessoa é quem já chegou, mesmo com horário depois', () => {
    const dia = montarDia([ag('1', '17:10'), ag('2', '18:00')], [at('a', '2', 'aguardando')], AGORA)
    expect(proximaPessoa(dia)?.id).toBe('2')
  })
  it('inclui encaixes e resume listas', () => {
    expect(montarDia([], [at('a', null, 'aguardando')], AGORA)[0].tipo).toBe('Encaixe')
    expect([resumoLista('A; B; C', 'medicamentos'), resumoLista('Dipirona', 'alergias'), resumoLista('', 'x')]).toEqual(['3 medicamentos', 'Dipirona', null])
  })
})
