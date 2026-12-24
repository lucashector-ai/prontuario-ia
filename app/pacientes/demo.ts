/**
 * Modo demonstração de /pacientes e /pacientes/[id]: pacientes fictícios de lib/demo-dados.ts
 * no formato que as telas usam. Nada é gravado.
 */
import { MEDICO_DEMO } from '@/lib/demo'
import type { Marcos } from '@/components/pacientes/situacao'
import { PACIENTES_DEMO, pacienteDemo, consultasDemo, type PacienteDemo } from '@/lib/demo-dados'

const diasAtras = (n: number, h = 10) => { const d = new Date(Date.now() - n * 864e5); d.setHours(h, 0, 0, 0); return d.toISOString() }

/** Paciente no formato da tabela `pacientes`. */
export function pacienteRegistroDemo(p: PacienteDemo) {
  return {
    id: p.id, nome: p.nome, telefone: p.telefone, email: p.email, cpf: p.cpf, data_nascimento: p.data_nascimento,
    sexo: p.sexo === 'F' ? 'Feminino' : 'Masculino',
    convenio: p.convenio || 'Particular', nr_carteirinha: p.convenio ? '0012345678' : null,
    alergias: p.alergias, comorbidades: p.comorbidades, medicamentos_uso: p.medicamentos_uso,
    cidade: p.cidade, endereco: null, foto_url: null,
    medico_id: MEDICO_DEMO.id, clinica_id: MEDICO_DEMO.clinica_id, criado_em: p.criado_em,
    medico: { id: MEDICO_DEMO.id, nome: MEDICO_DEMO.nome.replace(/^Dra?\.\s*/, '') },
  }
}

export const pacientesListaDemo = () => PACIENTES_DEMO.map(pacienteRegistroDemo)

/** Quem já tem horário marcado e quem passou da data do retorno, para a lista mostrar todas as situações. */
const COM_HORARIO = ['demo-pac-0', 'demo-pac-1', 'demo-pac-2', 'demo-pac-3', 'demo-pac-5', 'demo-pac-7', 'demo-pac-8', 'demo-pac-10']
const RETORNO_PASSOU: Record<string, number> = { 'demo-pac-6': 12, 'demo-pac-11': 34, 'demo-pac-x2': 3 }
const proximaDe = (p: PacienteDemo) => COM_HORARIO.includes(p.id) ? diasAtras(-(5 + (p.nome.length % 9)), 9 + (p.nome.length % 7)) : null

export function marcosDemo(): Marcos {
  const m: Marcos = { ultima: {}, proxima: {}, retorno: {} }
  for (const p of PACIENTES_DEMO) {
    if (p.ultimaHaDias != null) m.ultima[p.id] = diasAtras(p.ultimaHaDias)
    const prox = proximaDe(p)
    if (prox) m.proxima[p.id] = prox
    if (RETORNO_PASSOU[p.id]) m.retorno[p.id] = diasAtras(RETORNO_PASSOU[p.id]).slice(0, 10)
  }
  return m
}

/** Ficha completa: paciente, consultas e agendamentos coerentes com o histórico. */
export function fichaDemo(id: string) {
  const p = pacienteDemo(id)
  if (!p) return null
  const montar = (x: PacienteDemo, sufixo: string, assinatura: string | null) => consultasDemo(x).map(c => ({
    ...c, id: c.id + sufixo, medicos: { nome: MEDICO_DEMO.nome }, transcricao: null, prescricao: null, exames_solicitados: null, assinatura,
  }))
  const consultas = [
    ...montar(p, '', id === 'demo-pac-10' ? 'rascunho' : 'assinado'),
    // Quem tem doença crônica volta sempre: uma consulta anterior de acompanhamento
    ...(p.ultimaHaDias != null && p.comorbidades && /hipertens/i.test(p.comorbidades) ? montar({ ...p, ultimaHaDias: p.ultimaHaDias + 97, ultimoMotivo: 'Controle da pressão' }, '-ant', 'assinado') : []),
  ]
  const agendamentos: any[] = consultas.map(c => ({ id: 'demo-ag-' + c.id, paciente_id: p.id, medico_id: MEDICO_DEMO.id, data_hora: c.criado_em, tipo: 'consulta', status: 'realizado', motivo: c.motivo, duracao: '30' }))
  const prox = proximaDe(p)
  if (prox) agendamentos.push({
    id: 'demo-ag-prox-' + p.id, paciente_id: p.id, medico_id: MEDICO_DEMO.id, data_hora: prox,
    tipo: p.ultimaHaDias != null ? 'retorno' : 'consulta', status: 'agendado',
    motivo: p.ultimaHaDias != null ? p.ultimoMotivo || 'Acompanhamento' : 'Primeira consulta', duracao: '30',
  })
  return { paciente: pacienteRegistroDemo(p), consultas, agendamentos }
}
