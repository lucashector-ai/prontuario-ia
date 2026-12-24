/** Semana fictícia da Agenda em modo demonstração. Hoje é o mesmo dia do Início. */
import { diaDemo } from '@/components/inicio/demo'
import { MEDICO_DEMO } from '@/lib/demo'
import { PACIENTES_DEMO } from '@/lib/demo-dados'
import { diasDaSemana } from './comum'

export const MEDICO_2_DEMO = { id: 'demo-medico-2', nome: 'Dr. Marcos Vieira' }

export function dadosDemo() {
  const hoje = new Date()
  const pac = (id: string) => PACIENTES_DEMO.find(p => p.id === id)!
  const em = (dias: number, h: number, m = 0) => { const d = new Date(); d.setDate(d.getDate() + dias); d.setHours(h, m, 0, 0); return d }
  const criado = (dias: number) => new Date(Date.now() - dias * 864e5).toISOString()
  const pacientes = PACIENTES_DEMO.map(p => ({ id: p.id, nome: p.nome, telefone: p.telefone, medico_id: p.medico_id, data_nascimento: p.data_nascimento, convenio: p.convenio }))

  const { ags, fila } = diaDemo()
  const deHoje: any[] = ags.map((a, i) => ({
    ...a, paciente_id: a.pacientes?.id, duracao: '40', criado_em: criado(9 + i),
    ...(a.status === 'confirmado' ? { confirmado_via: 'whatsapp', confirmado_em: em(-1, 18, 12).toISOString() } : {}),
  }))

  let n = 0
  const ag = (dias: number, h: number, m: number, pid: string, tipo: string, extra: any = {}) => {
    const p = pac(`demo-pac-${pid}`), d = em(dias, h, m)
    const passado = d < hoje
    return {
      id: `demo-ag-${++n}`, medico_id: MEDICO_DEMO.id, paciente_id: p.id, pacientes: { nome: p.nome, telefone: p.telefone, convenio: p.convenio, data_nascimento: p.data_nascimento },
      data_hora: d.toISOString(), duracao: '40', tipo, status: passado ? 'realizado' : 'agendado', motivo: '', criado_em: criado(12), ...extra,
    }
  }
  const dia = (hoje.getDay() + 6) % 7 // segunda = 0
  const modelo: [number, number, number, string, string, any?][] = [
    [0, 8, 30, '9', 'consulta'], [0, 9, 20, '10', 'retorno'], [0, 10, 40, '6', 'consulta'], [0, 13, 30, '3', 'exame'], [0, 15, 0, '4', 'consulta', { duracao: '60' }],
    [1, 8, 0, '11', 'consulta'], [1, 9, 0, '7', 'consulta', { duracao: '60' }], [1, 10, 40, '2', 'consulta', { meet_link: '/teleconsulta' }], [1, 14, 0, '1', 'retorno'], [1, 15, 20, 'x1', 'consulta'],
    [2, 8, 0, '5', 'consulta'], [2, 8, 40, '8', 'retorno'], [2, 9, 20, '0', 'exame'], [2, 10, 40, '3', 'consulta'], [2, 14, 40, '10', 'exame'], [2, 16, 0, '9', 'consulta'],
    [3, 9, 0, '7', 'consulta', { meet_link: '/teleconsulta' }], [3, 10, 30, '6', 'retorno'], [3, 11, 10, 'x1', 'consulta'],
    [4, 8, 40, '2', 'consulta'], [4, 9, 20, '4', 'retorno'], [4, 10, 40, '11', 'consulta', { status: 'confirmado', confirmado_via: 'manual' }], [4, 14, 0, '5', 'consulta', { meet_link: '/teleconsulta' }], [4, 15, 20, '8', 'exame', { motivo: 'Eletrocardiograma' }],
  ]
  const daSemana = modelo.filter(([d]) => d !== dia).map(([d, h, m, pid, tipo, x]) => ag(d - dia, h, m, pid, tipo, x))
  const doOutro = [[0, 11, 30, '0'], [1, 11, 30, '4'], [2, 11, 30, '6'], [3, 14, 0, '9'], [4, 11, 30, '1']] as [number, number, number, string][]
  const segundo = doOutro.map(([d, h, m, pid]) => ag(d - dia, h, m, pid, 'consulta', { medico_id: MEDICO_2_DEMO.id }))

  // Próximo dia útil: quem ainda precisa confirmar
  const prox = hoje.getDay() === 5 ? 3 : hoje.getDay() === 6 ? 2 : 1
  const pendentes = [
    ag(prox, 16, 10, '3', 'consulta', { confirmacao_24h_enviada: true, confirmacao_24h_status: 'pendente', motivo: 'Retorno com exames', criado_em: criado(40) }),
    ag(prox, 17, 0, '9', 'consulta', { confirmacao_24h_enviada: true, confirmacao_24h_status: 'nao_confirmado' }),
  ]
  // Histórico de faltas para o aviso de risco
  const faltas = [ag(-35, 9, 0, '3', 'consulta', { status: 'faltou' }), ag(-70, 9, 0, '3', 'consulta', { status: 'faltou' })]

  const seg = diasDaSemana(hoje)[0]
  const almoco = (h: number) => { const d = new Date(seg); d.setDate(d.getDate() - 28); d.setHours(h, 0, 0, 0); return d.toISOString() }
  const bloqueios = [{ id: 'demo-blq-1', medico_id: MEDICO_DEMO.id, data_inicio: almoco(12), data_fim: almoco(13), motivo: 'Almoço', recorrente: true, dias_semana: '1,2,3,4,5'.split(',').filter(d => Number(d) !== hoje.getDay()).join(',') }]

  const espera = (id: string, pid: string | null, nome: string, telefone: string, x: any) => ({ id, medico_id: MEDICO_DEMO.id, paciente_id: pid, nome, telefone, tipo: 'consulta', preferencia_dias: [], preferencia_periodo: 'qualquer', prioridade: 0, status: 'aguardando', observacao: null, ...x })
  const listaEspera = [
    espera('dw1', 'demo-pac-x2', 'Lourdes Prado', '(11) 90000-1011', { prioridade: 2, observacao: 'Dor no joelho há 2 semanas', criado_em: criado(5) }),
    espera('dw2', null, 'Larissa Gomes', '(11) 90000-2001', { prioridade: 1, observacao: 'Prefere o primeiro horário', criado_em: criado(3) }),
    espera('dw3', 'demo-pac-7', 'Juliana Martins', '(11) 90000-1008', { tipo: 'retorno', preferencia_dias: [1, 3, 5], preferencia_periodo: 'tarde', criado_em: criado(8) }),
    espera('dw4', null, 'Eduardo Pires', '(11) 90000-2002', { tipo: 'exame', preferencia_dias: [2, 4], preferencia_periodo: 'manha', status: 'oferecido', criado_em: criado(10) }),
  ]
  const pedidos = [
    { id: 'demo-ped-1', nome_paciente: 'Larissa Gomes', telefone: '(11) 90000-2001', data_hora: em(4, 9).toISOString(), motivo: 'Check-up anual', primeira_consulta: true, medico_id: MEDICO_DEMO.id, medico: { nome: MEDICO_DEMO.nome } },
    { id: 'demo-ped-2', nome_paciente: 'Paulo Henrique Souza', telefone: '(11) 90000-1007', data_hora: em(5, 14).toISOString(), motivo: 'Retorno com exames', primeira_consulta: false, medico_id: MEDICO_DEMO.id, medico: { nome: MEDICO_DEMO.nome } },
  ]
  return { pacientes, agendamentos: [...deHoje, ...daSemana, ...segundo, ...pendentes, ...faltas], fila, bloqueios, listaEspera, pedidos, medicos: [{ id: MEDICO_DEMO.id, nome: MEDICO_DEMO.nome }, MEDICO_2_DEMO] }
}
