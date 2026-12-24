/** Uma clínica fictícia de três profissionais para a Visão da clínica em modo demonstração. Nada vem do banco. */
import { gerarDemo } from '@/lib/relatorios/demo'
import { filtrarPeriodo, resumir } from '@/lib/relatorios/calculos'
import { hojeSP, type Atendimento } from '@/lib/atendimento/comum'
import { janelasDoMes, mesSP, type VisaoClinica } from '@/lib/visao-clinica'
import type { AgendamentoDia } from './dia'

/** `agora` fica sempre no meio do expediente, para o dia ter passado e futuro a qualquer hora. */
export function visaoDemo(): { visao: VisaoClinica; fila: Atendimento[]; agora: number } {
  const real = new Date(), agora = new Date(real)
  agora.setHours(Math.min(16, Math.max(10, real.getHours())), real.getHours() < 10 || real.getHours() > 16 ? 20 : real.getMinutes(), 0, 0)
  const d = gerarDemo(real), dia = hojeSP()
  const hoje: AgendamentoDia[] = [], fila: Atendimento[] = []
  d.medicos.forEach((m, i) => {
    for (let k = 0, h = 8 * 60 + i * 30; h < 18 * 60; h += [45, 60, 75][i], k++) {
      if (h >= 720 && h < 780) continue
      const quando = new Date(agora); quando.setHours(0, h, 0, 0)
      const min = (agora.getTime() - quando.getTime()) / 6e4, id = `demo-v-${i}-${k}`
      const naClinica = min > -20 && min <= [45, 60, 75][i] - 20
      hoje.push({ id, data_hora: quando.toISOString(), tipo: 'consulta', status: naClinica ? 'confirmado' : min > 0 ? (k % 7 === 2 ? 'faltou' : 'realizado') : 'confirmado', motivo: null, meet_link: null, medico_id: m.id })
      if (naClinica) fila.push({
        id: 'at-' + id, clinica_id: 'demo', medico_id: m.id, paciente_id: null, agendamento_id: id, setor_id: null, consultorio_id: null, dia, senha: '', status: min >= 0 ? 'em_atendimento' : 'aguardando', prioridade: 'normal', origem: 'recepcao',
        horario_previsto: quando.toISOString(), chegada_em: new Date(agora.getTime() - 12 * 6e4).toISOString(), chamado_em: null, chamadas: 0, inicio_em: min >= 0 ? quando.toISOString() : null, fim_em: null, observacao: null,
      } as unknown as Atendimento)
    }
  })
  const j = janelasDoMes(dia, real)
  const conta = ({ de, ate }: { de: Date; ate: Date }) => {
    const r = resumir(filtrarPeriodo(d.agendamentos, { ini: de, fim: ate }, a => a.data_hora), real)
    return { realizados: r.realizados, faltas: r.faltas, novos: filtrarPeriodo(d.pacientes, { ini: de, fim: ate }, p => p.criado_em).length }
  }
  return {
    agora: agora.getTime(), fila,
    visao: {
      profissionais: d.medicos.map(m => ({ id: m.id, nome: m.nome, especialidade: m.especialidade || null, foto_url: null })), hoje,
      pendencias: { pedidos: 2, semConfirmacao: 6, saidas: 1, retornos: 5, guias: 4, assinar: 3, estoqueBaixo: 2, estoqueVencendo: 1 },
      mes: { atual: conta(j.atual), antes: conta(j.antes) },
      porMes: [-5, -4, -3, -2, -1, 0].map(n => ({ mes: mesSP(dia, n).mes, realizados: conta({ de: mesSP(dia, n).inicio, ate: mesSP(dia, n + 1).inicio }).realizados })),
      creditos: { plano: 'clinica', limite: 400, extras: 0, usados: 262, disponivel: 138 },
    },
  }
}
