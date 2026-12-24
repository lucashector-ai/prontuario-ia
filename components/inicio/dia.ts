/** Regras do Início: junta a agenda do dia com a fila da recepção e diz a situação de cada paciente. */
import type { BadgeTone } from '@/components/ui'
import { ordenarFila, type Atendimento, type StatusAtendimento } from '@/lib/atendimento/comum'

export type PacienteDia = { id: string; nome: string; telefone?: string | null; convenio?: string | null; alergias?: string | null; medicamentos_uso?: string | null; foto_url?: string | null }
export type AgendamentoDia = {
  id: string; data_hora: string; tipo: string | null; status: string; motivo: string | null; meet_link: string | null; medico_id: string
  confirmacao_24h_enviada?: boolean | null; confirmacao_24h_status?: string | null; pacientes?: PacienteDia | null
}
export type LinhaDia = {
  id: string; hora: string; medico_id: string; paciente: PacienteDia | null; motivo: string | null; tipo: string; online: boolean
  agendamento_id: string | null; atendimento: Atendimento | null
  situacao: { texto: string; tom: BadgeTone }
  grupo: 'por_atender' | 'encerrada'; faltou: boolean; atendido: boolean
  acao: 'remarcar' | 'lembrar' | null
}

const TIPO: Record<string, string> = { consulta: 'Consulta', retorno: 'Retorno', exame: 'Exames', urgencia: 'Urgência', procedimento: 'Procedimento' }
const NA_FILA: Partial<Record<StatusAtendimento, { texto: string; tom: BadgeTone }>> = {
  aguardando_triagem: { texto: 'Na triagem', tom: 'info' }, em_triagem: { texto: 'Na triagem', tom: 'info' },
  aguardando: { texto: 'Na recepção', tom: 'info' }, chamado: { texto: 'Chamado', tom: 'info' }, em_atendimento: { texto: 'Em consulta', tom: 'info' },
}

export function montarDia(ags: AgendamentoDia[], fila: Atendimento[], agora: number): LinhaDia[] {
  const porAg = new Map(fila.filter(a => a.agendamento_id && a.status !== 'cancelado').map(a => [a.agendamento_id!, a]))
  const linhas = ags.map((a): LinhaDia => {
    const at = porAg.get(a.id) || null
    const online = !!a.meet_link
    const base = {
      id: a.id, hora: a.data_hora, medico_id: a.medico_id, paciente: a.pacientes || null, motivo: a.motivo, online,
      tipo: online ? 'Teleconsulta' : TIPO[a.tipo || 'consulta'] || 'Consulta', agendamento_id: a.id, atendimento: at,
      faltou: false, atendido: false, acao: null as LinhaDia['acao'],
    }
    const encerrada = (texto: string, tom: BadgeTone, extra: Partial<LinhaDia> = {}): LinhaDia => ({ ...base, situacao: { texto, tom }, grupo: 'encerrada', ...extra })
    if (a.status === 'cancelado') return encerrada('Cancelada', 'neutral')
    if (at?.status === 'finalizado' || a.status === 'realizado') return encerrada('Concluída', 'neutral', { atendido: true })
    if (a.status === 'faltou' || at?.status === 'ausente') return encerrada('Faltou', 'danger', { faltou: true, acao: 'remarcar' })
    const naFila = at && NA_FILA[at.status]
    if (naFila) return { ...base, situacao: naFila, grupo: 'por_atender' }
    const espera = (texto: string, tom: BadgeTone, acao: LinhaDia['acao'] = null): LinhaDia => ({ ...base, situacao: { texto, tom }, grupo: 'por_atender', acao })
    if (a.confirmacao_24h_status === 'nao_confirmado') return espera('Avisou que não vem', 'danger', 'remarcar')
    if (new Date(a.data_hora).getTime() < agora - 15 * 60000) return espera('Não chegou', 'warning')
    if (a.status === 'confirmado') return espera('Confirmada', 'success')
    if (a.confirmacao_24h_enviada) return espera('Sem resposta', 'warning', 'lembrar')
    return espera('Agendada', 'neutral')
  })
  // Encaixes: chegaram na recepção sem horário marcado
  const ids = new Set(ags.map(a => a.id))
  fila.filter(a => a.status !== 'cancelado' && !(a.agendamento_id && ids.has(a.agendamento_id))).forEach(at => {
    const s = NA_FILA[at.status]
    linhas.push({
      id: at.id, hora: at.horario_previsto || at.chegada_em, medico_id: at.medico_id, paciente: at.paciente || null, motivo: at.observacao, online: false,
      tipo: 'Encaixe', agendamento_id: at.agendamento_id, atendimento: at, acao: null, atendido: at.status === 'finalizado', faltou: at.status === 'ausente',
      situacao: s || (at.status === 'ausente' ? { texto: 'Faltou', tom: 'danger' } : { texto: 'Concluída', tom: 'neutral' }), grupo: s ? 'por_atender' : 'encerrada',
    })
  })
  return linhas.sort((a, b) => a.hora.localeCompare(b.hora))
}

/** Quem é a próxima pessoa: em consulta, depois quem já chegou (na ordem da fila), depois o próximo horário. */
export function proximaPessoa(linhas: LinhaDia[]): LinhaDia | null {
  const abertas = linhas.filter(l => l.grupo === 'por_atender' && l.paciente)
  const com = (s: StatusAtendimento) => abertas.find(l => l.atendimento?.status === s)
  const naEspera = ordenarFila(abertas.filter(l => l.atendimento?.status === 'aguardando').map(l => l.atendimento!))[0]
  return com('em_atendimento') || com('chamado') || abertas.find(l => naEspera && l.atendimento?.id === naEspera.id)
    || abertas.find(l => l.situacao.tom !== 'danger' && l.situacao.texto !== 'Não chegou') || abertas[0] || null
}

/** "Losartana 50 mg; Metformina" vira "2 medicamentos". */
export function resumoLista(texto: string | null | undefined, plural: string) {
  const itens = (texto || '').split(/[;\n]+/).map(x => x.trim()).filter(Boolean)
  return itens.length === 0 ? null : itens.length === 1 ? itens[0] : `${itens.length} ${plural}`
}
