/** Um dia fictício para o Início em modo demonstração. Nada vem do banco. */
import { MEDICO_DEMO } from '@/lib/demo'
import { PACIENTES_DEMO } from '@/lib/demo-dados'
import type { Atendimento } from '@/lib/atendimento/comum'
import type { AgendamentoDia } from './dia'

/** O dia é montado em volta do horário atual, sempre dentro do expediente. */
export function diaDemo(): { ags: AgendamentoDia[]; fila: Atendimento[] } {
  const base = new Date(); base.setHours(Math.min(16, Math.max(12, base.getHours())), base.getMinutes() < 30 ? 0 : 30, 0, 0)
  const em = (n: number) => new Date(base.getTime() + n * 40 * 60000).toISOString()
  const itens: [number, string, string, string | null, Partial<AgendamentoDia>][] = [
    [-5, 'consulta', 'realizado', 'Check-up anual', {}],
    [-4, 'retorno', 'realizado', 'Controle da pressão', {}],
    [-3, 'exame', 'realizado', 'Resultado de exames', {}],
    [-2, 'consulta', 'faltou', 'Dor lombar', {}],
    [-1, 'retorno', 'realizado', 'Retorno', {}],
    [0, 'consulta', 'confirmado', 'Dor de cabeça há 3 dias', {}],
    [1, 'exame', 'confirmado', 'Eletrocardiograma', {}],
    [2, 'consulta', 'confirmado', 'Ajuste de medicação', { meet_link: '/teleconsulta' }],
    [3, 'consulta', 'agendado', 'Primeira consulta', { confirmacao_24h_enviada: true, confirmacao_24h_status: 'pendente' }],
  ]
  const ordem = [0, 1, 3, 4, 7, 10, 5, 6, 8]
  const ags = itens.map(([n, tipo, status, motivo, x], i): AgendamentoDia => {
    const p = PACIENTES_DEMO.find(q => q.id === (ordem[i] === 10 ? 'demo-pac-x2' : `demo-pac-${ordem[i]}`)) || PACIENTES_DEMO[i]
    return { id: `demo-dia-${i}`, data_hora: em(n), tipo, status, motivo, meet_link: null, medico_id: MEDICO_DEMO.id, pacientes: { id: p.id, nome: p.nome, telefone: p.telefone, convenio: p.convenio, alergias: p.alergias, medicamentos_uso: p.medicamentos_uso }, ...x }
  })
  const atual = ags[5]
  const fila = [{
    id: 'demo-at-dia', clinica_id: 'demo', medico_id: MEDICO_DEMO.id, paciente_id: atual.pacientes!.id, agendamento_id: atual.id, setor_id: null, consultorio_id: null, dia: '', senha: 'A12',
    status: 'aguardando', prioridade: 'normal', origem: 'recepcao', horario_previsto: atual.data_hora, chegada_em: new Date(Date.now() - 12 * 60000).toISOString(), chamado_em: null, chamadas: 0,
    inicio_em: null, fim_em: null, observacao: null,
  }] as Atendimento[]
  return { ags, fila }
}

export const PENDENCIAS_DEMO = { assinar: 2, conversas: 3, guias: 4, retornos: 5 }

export const AVISOS_DEMO = [
  { id: 'a1', titulo: 'Beatriz Alves pediu para remarcar', descricao: 'Quer passar para segunda de manhã', minutos: 8 },
  { id: 'a2', titulo: 'Rafael Mendes aceitou o horário da lista de espera', descricao: null, minutos: 29 },
  { id: 'a3', titulo: 'Lúcia Martins avisou que não vem', descricao: 'Consulta de amanhã às 9:00', minutos: 72 },
]
