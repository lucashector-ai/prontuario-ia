import { supabase } from '@/lib/supabase'

export type AgendaConfig = {
  duracao_consulta_min: number
  antecedencia_minima_horas: number
  antecedencia_maxima_dias: number
  dias_semana: number[]
  horario_inicio: string
  horario_fim: string
  intervalo_almoco: [string, string] | null
  modo_aprovacao: 'automatico' | 'manual'
  formulario_template_id?: string | null
}

export const CONFIG_DEFAULT: AgendaConfig = {
  duracao_consulta_min: 30,
  antecedencia_minima_horas: 24,
  antecedencia_maxima_dias: 60,
  dias_semana: [1, 2, 3, 4, 5],
  horario_inicio: '09:00',
  horario_fim: '18:00',
  intervalo_almoco: ['12:00', '13:00'],
  modo_aprovacao: 'automatico',
  formulario_template_id: null,
}

export function parseConfig(raw: any): AgendaConfig {
  if (!raw || typeof raw !== 'object') return CONFIG_DEFAULT
  return {
    duracao_consulta_min: Number(raw.duracao_consulta_min) || CONFIG_DEFAULT.duracao_consulta_min,
    antecedencia_minima_horas: raw.antecedencia_minima_horas !== undefined ? Number(raw.antecedencia_minima_horas) : CONFIG_DEFAULT.antecedencia_minima_horas,
    antecedencia_maxima_dias: Number(raw.antecedencia_maxima_dias) || CONFIG_DEFAULT.antecedencia_maxima_dias,
    dias_semana: Array.isArray(raw.dias_semana) ? raw.dias_semana : CONFIG_DEFAULT.dias_semana,
    horario_inicio: raw.horario_inicio || CONFIG_DEFAULT.horario_inicio,
    horario_fim: raw.horario_fim || CONFIG_DEFAULT.horario_fim,
    intervalo_almoco: raw.intervalo_almoco === null ? null : Array.isArray(raw.intervalo_almoco) ? raw.intervalo_almoco : CONFIG_DEFAULT.intervalo_almoco,
    formulario_template_id: raw.formulario_template_id || null,
    modo_aprovacao: raw.modo_aprovacao === 'manual' ? 'manual' : 'automatico',
  }
}

function hhmmParaMin(hhmm: string): number {
  const partes = hhmm.split(':').map(Number)
  return partes[0] * 60 + partes[1]
}

function minParaHhmm(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0')
}

function gerarSlotsTeoricos(config: AgendaConfig): string[] {
  const inicioMin = hhmmParaMin(config.horario_inicio)
  const fimMin = hhmmParaMin(config.horario_fim)
  const duracao = config.duracao_consulta_min
  const slots: string[] = []

  for (let t = inicioMin; t + duracao <= fimMin; t += duracao) {
    const slotInicio = t
    const slotFim = t + duracao

    if (config.intervalo_almoco) {
      const aIni = hhmmParaMin(config.intervalo_almoco[0])
      const aFim = hhmmParaMin(config.intervalo_almoco[1])
      if (slotInicio < aFim && slotFim > aIni) continue
    }

    slots.push(minParaHhmm(t))
  }

  return slots
}

// Tudo aqui é horário de São Paulo, seja qual for o fuso do servidor ou do aparelho do paciente.
const DIA_MS = 24 * 60 * 60 * 1000
const instante = (dataISO: string, hhmm: string) => new Date(`${dataISO}T${hhmm}:00-03:00`).getTime()
export const diaSP = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
export const horaSP = (d: Date) => d.toLocaleTimeString('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })

export type Ocupacao = {
  marcados: { data_hora: string; duracao?: string | number | null }[]
  bloqueios: { data_inicio: string; data_fim: string; recorrente?: boolean | null; dias_semana?: string | null }[]
}

/** Horários livres de um dia: fora de consultas, pedidos em aberto, bloqueios da agenda e da antecedência mínima. */
export function slotsLivres(dataISO: string, config: AgendaConfig, { marcados, bloqueios }: Ocupacao, agora = new Date()): string[] {
  const diaSemana = new Date(dataISO + 'T12:00:00Z').getUTCDay()
  if (!config.dias_semana.includes(diaSemana)) return []

  const ocupados: [number, number][] = marcados.map(m => {
    const de = new Date(m.data_hora).getTime()
    return [de, de + (Number(m.duracao) || config.duracao_consulta_min) * 60000]
  })
  for (const b of bloqueios) {
    const de = new Date(b.data_inicio), ate = new Date(b.data_fim)
    if (b.recorrente && b.dias_semana) {
      // Semanal: vale nos dias escolhidos, a partir da data de início, sempre no mesmo horário
      if (b.dias_semana.split(',').map(d => d.trim()).includes(String(diaSemana)) && dataISO >= diaSP(de)) ocupados.push([instante(dataISO, horaSP(de)), instante(dataISO, horaSP(ate))])
    } else ocupados.push([de.getTime(), ate.getTime()])
  }

  const limite = agora.getTime() + config.antecedencia_minima_horas * 3600000
  return gerarSlotsTeoricos(config).filter(hhmm => {
    const de = instante(dataISO, hhmm), ate = de + config.duracao_consulta_min * 60000
    return de >= limite && !ocupados.some(([i, f]) => de < f && ate > i)
  })
}

async function buscarOcupacao(medicoId: string, deISO: string, ateISO: string): Promise<Ocupacao> {
  // Um dia antes: consulta longa ou bloqueio que começou na véspera ainda ocupa a manhã
  const de = new Date(instante(deISO, '00:00') - DIA_MS).toISOString(), ate = new Date(instante(ateISO, '00:00') + DIA_MS).toISOString()
  const [ags, pedidos, bloqueios] = await Promise.all([
    supabase.from('agendamentos').select('data_hora, status, duracao').eq('medico_id', medicoId).gte('data_hora', de).lt('data_hora', ate),
    supabase.from('agenda_publica_solicitacoes').select('data_hora, agendamento_id').eq('medico_id', medicoId).gte('data_hora', de).lt('data_hora', ate)
      .in('status', ['aguardando_confirmacao', 'pendente', 'confirmado']),
    supabase.from('bloqueios_agenda').select('data_inicio, data_fim, recorrente, dias_semana').eq('medico_id', medicoId).lt('data_inicio', ate)
      .or(`recorrente.eq.true,data_fim.gt."${de}"`),   // o que já passou fica de fora
  ])
  // Sem saber o que está ocupado, não oferece horário
  const falha = ags.error || pedidos.error || bloqueios.error
  if (falha) throw new Error(falha.message)
  return {
    marcados: [
      ...(ags.data || []).filter((a: any) => a.status !== 'cancelado'),
      // Pedido que já virou consulta conta pela consulta (se ela for cancelada, o horário volta)
      ...(pedidos.data || []).filter((s: any) => !s.agendamento_id),
    ] as Ocupacao['marcados'],
    bloqueios: (bloqueios.data || []) as Ocupacao['bloqueios'],
  }
}

export async function calcularSlotsDisponiveis(medicoId: string, dataISO: string, config: AgendaConfig): Promise<string[]> {
  if (dataISO > diaSP(new Date(Date.now() + config.antecedencia_maxima_dias * DIA_MS))) return []
  return slotsLivres(dataISO, config, await buscarOcupacao(medicoId, dataISO, dataISO))
}

export async function calcularDisponibilidadeMes(medicoId: string, ano: number, mes: number, config: AgendaConfig): Promise<Record<string, number>> {
  const result: Record<string, number> = {}
  const prefixo = `${ano}-${String(mes).padStart(2, '0')}-`
  const ultimoDia = new Date(Date.UTC(ano, mes, 0)).getUTCDate()
  const hoje = diaSP(new Date()), max = diaSP(new Date(Date.now() + config.antecedencia_maxima_dias * DIA_MS))
  const dias = Array.from({ length: ultimoDia }, (_, i) => prefixo + String(i + 1).padStart(2, '0')).filter(d => d >= hoje && d <= max)
  if (!dias.length) return result
  const ocupacao = await buscarOcupacao(medicoId, dias[0], dias[dias.length - 1])
  for (const dia of dias) {
    const n = slotsLivres(dia, config, ocupacao).length
    if (n) result[dia] = n
  }
  return result
}
