import { describe, expect, it } from 'vitest'
import { juntarMarcos, situacaoDoPaciente } from '@/components/pacientes/situacao'

const agora = new Date('2026-07-10T12:00:00Z').getTime()
const ag = (paciente_id: string, data_hora: string, status: string) => ({ paciente_id, data_hora, status })

describe('situação do paciente na lista', () => {
  const m = juntarMarcos(
    [ag('a', '2026-07-20T12:00:00Z', 'agendado'), ag('a', '2026-07-15T12:00:00Z', 'confirmado'), ag('a', '2026-07-12T12:00:00Z', 'cancelado'), ag('b', '2026-05-01T12:00:00Z', 'realizado'), ag('b', '2026-06-01T12:00:00Z', 'faltou')],
    [{ paciente_id: 'b', criado_em: '2026-05-03T12:00:00Z' }, { paciente_id: 'd', criado_em: '2026-01-03T12:00:00Z' }],
    [{ paciente_id: 'b', data_prevista: '2026-07-01' }, { paciente_id: 'd', data_prevista: '2026-08-01' }], agora)

  it('usa a próxima mais perto e ignora cancelada e falta', () => {
    expect(m.proxima.a).toBe('2026-07-15T12:00:00Z')
    expect(m.ultima.b).toBe('2026-05-03T12:00:00Z')
  })
  it('retorno só atrasa depois da data e sem consulta marcada', () => {
    expect(situacaoDoPaciente('b', m, '2026-07-10', true).grupo).toBe('atrasado')
    expect(situacaoDoPaciente('d', m, '2026-07-10', true).grupo).toBe('sem_marcar')
    expect(situacaoDoPaciente('b', { ...m, proxima: { b: '2026-07-12T12:00:00Z' } }, '2026-07-10', true).grupo).toBe('marcada')
  })
  it('só afirma primeira vez quando o histórico é visível', () => {
    expect(situacaoDoPaciente('x', m, '2026-07-10', true).grupo).toBe('primeira')
    expect(situacaoDoPaciente('x', m, '2026-07-10', false).grupo).toBe('sem_marcar')
  })
})
