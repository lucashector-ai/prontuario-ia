/**
 * Em que pé está cada paciente da lista: última consulta, próxima marcada e retorno que passou da data.
 * As datas vêm da agenda, das consultas que a pessoa logada pode ler e dos retornos pedidos.
 */
import type { BadgeTone } from '@/components/ui'

export type Marcos = { ultima: Record<string, string>; proxima: Record<string, string>; retorno: Record<string, string> }
export type FiltroSituacao = 'todos' | 'marcada' | 'atrasado' | 'primeira'
export type Situacao = { grupo: FiltroSituacao | 'sem_marcar'; texto: string; tom: BadgeTone }

type Ag = { paciente_id: string | null; data_hora: string; status: string | null }

export function juntarMarcos(ags: Ag[], consultas: { paciente_id: string | null; criado_em: string }[], retornos: { paciente_id: string | null; data_prevista: string }[], agora = Date.now()): Marcos {
  const m: Marcos = { ultima: {}, proxima: {}, retorno: {} }
  const maior = (id: string | null, d: string) => { if (id && (!m.ultima[id] || new Date(d) > new Date(m.ultima[id]))) m.ultima[id] = d }
  for (const a of ags) {
    if (!a.paciente_id) continue
    if (a.status === 'realizado') maior(a.paciente_id, a.data_hora)
    else if ((a.status === 'agendado' || a.status === 'confirmado') && new Date(a.data_hora).getTime() >= agora && (!m.proxima[a.paciente_id] || new Date(a.data_hora) < new Date(m.proxima[a.paciente_id]))) m.proxima[a.paciente_id] = a.data_hora
  }
  for (const c of consultas) maior(c.paciente_id, c.criado_em)
  for (const r of retornos) if (r.paciente_id && (!m.retorno[r.paciente_id] || r.data_prevista < m.retorno[r.paciente_id])) m.retorno[r.paciente_id] = r.data_prevista
  return m
}

/**
 * `conhecido`: quem está logado enxerga todo o histórico deste paciente? Médico não lê a consulta do colega,
 * então só dá para afirmar "Primeira vez" quando o histórico é visível.
 */
export function situacaoDoPaciente(id: string, m: Marcos, hoje: string, conhecido: boolean): Situacao {
  if (m.retorno[id] && m.retorno[id] < hoje && !m.proxima[id]) return { grupo: 'atrasado', texto: 'Retorno atrasado', tom: 'warning' }
  if (!m.ultima[id] && conhecido) return { grupo: 'primeira', texto: 'Primeira vez', tom: 'neutral' }
  if (m.proxima[id]) return { grupo: 'marcada', texto: 'Consulta marcada', tom: 'info' }
  return { grupo: 'sem_marcar', texto: 'Sem consulta marcada', tom: 'neutral' }
}
