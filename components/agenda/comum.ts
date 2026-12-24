/** Regras e constantes da Agenda, sem tela e sem banco. */
import type { BadgeTone } from '@/components/ui'
import type { RiscoFalta } from '@/lib/agenda/riscoFalta'
import { DIAS_SEMANA_CURTOS, PERIODOS } from '@/components/confirmacoes/modelos'

export type Visao = 'dia' | 'semana' | 'mes'
export type Prof = { id: string; nome: string; cor: string }

/** Só a primeira letra maiúscula ("Dezembro de 2026"). */
export const cap = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t)

// ── Tipos: fundo e texto do horário na grade, marca na legenda ───────────────
export const TIPOS = {
  consulta: { label: 'Consulta', fundo: 'var(--ag-consulta)', texto: 'var(--ag-consulta-t)', marca: '#9DBFF2' },
  retorno: { label: 'Retorno', fundo: 'var(--ag-retorno)', texto: 'var(--ag-retorno-t)', marca: '#93CFB9' },
  teleconsulta: { label: 'Teleconsulta', fundo: 'var(--ag-teleconsulta)', texto: 'var(--ag-teleconsulta-t)', marca: '#B9A9E6' },
  exame: { label: 'Exames', fundo: 'var(--ag-exames)', texto: 'var(--ag-exames-t)', marca: '#E5BE8A' },
  urgencia: { label: 'Urgência', fundo: '#FBE3E0', texto: '#7F2A22', marca: '#E9A39B' },
}
export type TipoKey = keyof typeof TIPOS
/** Tipos que se escolhem ao marcar. Teleconsulta é qualquer um deles com sala de vídeo. */
export const TIPOS_MARCAR: TipoKey[] = ['consulta', 'retorno', 'exame', 'urgencia']
export const chaveTipo = (ag: any): TipoKey => (ag.meet_link ? 'teleconsulta' : ag.tipo in TIPOS ? ag.tipo : 'consulta')

export const STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  agendado: { label: 'Agendada', tone: 'neutral' },
  confirmado: { label: 'Confirmada', tone: 'success' },
  realizado: { label: 'Concluída', tone: 'neutral' },
  faltou: { label: 'Faltou', tone: 'danger' },
  cancelado: { label: 'Cancelada', tone: 'neutral' },
}

// ── Lista de espera ──────────────────────────────────────────────────────────
export const TIPOS_ESPERA = [
  { value: 'consulta', label: 'Consulta' },
  { value: 'retorno', label: 'Retorno' },
  { value: 'exame', label: 'Exame' },
]
export const PRIORIDADES = [
  { value: '0', label: 'Normal' },
  { value: '1', label: 'Alta' },
  { value: '2', label: 'Urgente' },
]
/** Segunda a domingo, nos valores de Date.getDay. */
export const DIAS_ESPERA = [1, 2, 3, 4, 5, 6, 0]
export const FORM_ESPERA_VAZIO = {
  modo: 'paciente' as 'paciente' | 'contato',
  paciente_id: '', nome: '', telefone: '', medico_id: '',
  tipo: 'consulta', preferencia_dias: [] as number[], preferencia_periodo: 'qualquer',
  prioridade: '0', observacao: '',
}
/** Prioridade maior primeiro; depois quem entrou antes. */
export const ordenarEspera = (l: any[]) => [...l].sort((a, b) =>
  (Number(b.prioridade) || 0) - (Number(a.prioridade) || 0) || String(a.criado_em || '').localeCompare(String(b.criado_em || '')))

/** "Consulta, seg e qua, tarde" */
export function resumoPreferencias(w: any) {
  const tipo = TIPOS_ESPERA.find(t => t.value === w.tipo)?.label || 'Consulta'
  const dias: number[] = Array.isArray(w.preferencia_dias) ? w.preferencia_dias : []
  const nomes = DIAS_ESPERA.filter(d => dias.includes(d)).map(d => DIAS_SEMANA_CURTOS[d].toLowerCase())
  const diasTxt = !nomes.length || nomes.length === 7 ? 'qualquer dia' : nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
  const per = w.preferencia_periodo && w.preferencia_periodo !== 'qualquer' ? PERIODOS.find(p => p.value === w.preferencia_periodo)?.label.toLowerCase() : ''
  return [tipo, diasTxt, per].filter(Boolean).join(', ')
}

// ── Datas ────────────────────────────────────────────────────────────────────
export const HORA_MS = 3600e3
/** Segunda = 0 … domingo = 6 */
export const dowSeg = (d: Date) => (d.getDay() + 6) % 7
export const mesmoDia = (a: Date, b: Date) => a.toDateString() === b.toDateString()
export const fmtHora = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
export const fmtMesAno = (d: Date) => cap(d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }))
const mesLongo = (d: Date) => d.toLocaleDateString('pt-BR', { month: 'long' })
export const diaDaSemana = (d: Date) => cap(d.toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', ''))
export const fimDe = (ag: any) => new Date(new Date(ag.data_hora).getTime() + (Number(ag.duracao) || 30) * 60000)
/** Valor de um campo datetime-local na hora do navegador. */
export const paraCampoLocal = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)

export function diasDaSemana(date: Date) {
  return Array.from({ length: 7 }, (_, i) => new Date(date.getFullYear(), date.getMonth(), date.getDate() - dowSeg(date) + i))
}

/** Grade do mês começando na segunda, só com as semanas necessárias (4 a 6). */
export function gradeDoMes(date: Date) {
  const primeiro = new Date(date.getFullYear(), date.getMonth(), 1)
  const diasNoMes = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  const semanas = Math.ceil((dowSeg(primeiro) + diasNoMes) / 7)
  return Array.from({ length: semanas * 7 }, (_, i) => new Date(date.getFullYear(), date.getMonth(), 1 - dowSeg(primeiro) + i))
}

/** "21 a 25 de dezembro", "29 de dezembro a 2 de janeiro", "Quarta, 23 de dezembro", "Dezembro de 2026" */
export function tituloIntervalo(visao: Visao, dias: Date[]) {
  const a = dias[0], b = dias[dias.length - 1]
  if (visao === 'mes') return fmtMesAno(a)
  if (visao === 'dia') return `${diaDaSemana(a)}, ${a.getDate()} de ${mesLongo(a)}`
  if (a.getMonth() === b.getMonth()) return `${a.getDate()} a ${b.getDate()} de ${mesLongo(b)}`
  return `${a.getDate()} de ${mesLongo(a)} a ${b.getDate()} de ${mesLongo(b)}`
}

/**
 * Colunas da semana. Sábado e domingo só aparecem quando a clínica usa esses dias.
 * Um dia com consulta marcada nunca some, mesmo com o fim de semana escondido.
 */
export function colunasDaSemana(dias: Date[], ags: any[], hoje: Date | null, selecionado: Date, fds: boolean | null) {
  const chaves = new Set(ags.map(a => new Date(a.data_hora).toDateString()))
  const habito = new Set(ags.filter(a => a.status !== 'cancelado').map(a => new Date(a.data_hora).getDay()))
  return dias.filter(d => {
    if (d.getDay() !== 0 && d.getDay() !== 6) return true
    if (fds || chaves.has(d.toDateString())) return true
    return fds === null && (habito.has(d.getDay()) || mesmoDia(d, selecionado) || (!!hoje && mesmoDia(d, hoje)))
  })
}

export const ehAniversario = (nasc: string | null | undefined, alvo: Date) => {
  // "AAAA-MM-DD" lido como data local: new Date() voltaria um dia no Brasil
  const m = /^\d{4}-(\d{2})-(\d{2})/.exec(nasc || '')
  return !!m && Number(m[1]) === alvo.getMonth() + 1 && Number(m[2]) === alvo.getDate()
}

// ── Nomes ────────────────────────────────────────────────────────────────────
export const nomeDe = (ag: any): string => ag.pacientes?.nome || ag.paciente_nome || (ag.paciente_id ? 'Paciente' : 'Encaixe')
/** "Dra. Helena Duarte" vira "Dra. Helena"; sem título, só o primeiro nome. */
export const nomeCurto = (nome: string) => {
  const p = (nome || '').split(' ').filter(Boolean)
  return /^dra?\.?$/i.test(p[0] || '') ? p.slice(0, 2).join(' ') : p[0] || ''
}

// ── Grade ────────────────────────────────────────────────────────────────────
export type NaColuna = { ag: any; ini: number; fim: number; l: number; L: number }
/** Consultas no mesmo horário dividem a coluna do dia lado a lado. */
export function calcularColunas(ags: any[]): NaColuna[] {
  const itens = ags.map(a => {
    const d = new Date(a.data_hora), ini = d.getHours() * 60 + d.getMinutes()
    return { ag: a, ini, fim: ini + (Number(a.duracao) || 30), l: 0, L: 1 }
  }).sort((a, b) => a.ini - b.ini)
  let grupo: NaColuna[] = [], fimGrupo = -1
  const fechar = () => {
    const livres: number[] = []
    grupo.forEach(it => {
      let l = livres.findIndex(f => f <= it.ini)
      if (l < 0) { l = livres.length; livres.push(0) }
      livres[l] = it.fim; it.l = l
    })
    grupo.forEach(it => { it.L = livres.length })
    grupo = []
  }
  itens.forEach(it => {
    if (it.ini >= fimGrupo) { fechar(); fimGrupo = -1 }
    grupo.push(it); fimGrupo = Math.max(fimGrupo, it.fim)
  })
  fechar()
  return itens
}

export const ehDiaInteiro = (b: any) => {
  const i = new Date(b.data_inicio), f = new Date(b.data_fim)
  return i.getHours() === 0 && i.getMinutes() === 0 && f.getHours() === 23 && f.getMinutes() === 59
}

/** Bloqueios que valem no dia, com os semanais já trazidos para a data. */
export function bloqueiosDoDia(bloqueios: any[], dia: Date): any[] {
  const iniDia = new Date(dia); iniDia.setHours(0, 0, 0, 0)
  const fimDia = new Date(dia); fimDia.setHours(23, 59, 59, 999)
  return bloqueios.flatMap((b: any) => {
    const dIni = new Date(b.data_inicio), dFim = new Date(b.data_fim)
    if (b.recorrente && b.dias_semana) {
      if (!b.dias_semana.split(',').includes(dia.getDay().toString())) return []
      if (iniDia < new Date(new Date(b.data_inicio).setHours(0, 0, 0, 0))) return []
      const i = new Date(dia), f = new Date(dia)
      i.setHours(dIni.getHours(), dIni.getMinutes(), 0, 0); f.setHours(dFim.getHours(), dFim.getMinutes(), 0, 0)
      return [{ ...b, data_inicio: i.toISOString(), data_fim: f.toISOString() }]
    }
    if (dFim < iniDia || dIni > fimDia) return []
    // Período de vários dias: em cada dia vale só o trecho daquele dia
    return [{ ...b, data_inicio: (dIni < iniDia ? iniDia : dIni).toISOString(), data_fim: (dFim > fimDia ? fimDia : dFim).toISOString() }]
  })
}

// ── Confirmação de presença ──────────────────────────────────────────────────
export type SinalConfirmacao = { tom: 'ok' | 'atencao' | 'erro'; texto: string }
/** Ponto mostrado no horário: confirmou, sem resposta, não confirmou a menos de 6h ou avisou que não vem. */
export function sinalDeConfirmacao(ag: any, agora: Date | null): SinalConfirmacao | null {
  if (ag.status !== 'agendado' && ag.status !== 'confirmado') return null
  if (ag.status === 'confirmado' || ag.confirmacao_24h_status === 'confirmado') return { tom: 'ok', texto: 'Presença confirmada' }
  if (ag.confirmacao_24h_status === 'nao_confirmado') return { tom: 'erro', texto: 'Avisou que não vem' }
  const falta = agora ? new Date(ag.data_hora).getTime() - agora.getTime() : Infinity
  if (falta > 0 && falta < 6 * HORA_MS) return { tom: 'atencao', texto: 'Ainda não confirmou e faltam menos de 6 horas' }
  if (ag.confirmacao_24h_enviada && ag.confirmacao_24h_status === 'pendente') return { tom: 'atencao', texto: 'Lembrete enviado, sem resposta' }
  return null
}

/** Frase do painel de detalhe sobre a confirmação. */
export function textoDeConfirmacao(ag: any): string | null {
  if (ag.status !== 'agendado' && ag.status !== 'confirmado') return null
  const cs = ag.confirmacao_24h_status
  if (ag.status === 'confirmado' || cs === 'confirmado') {
    const via = ag.confirmado_via === 'whatsapp' ? ' pelo WhatsApp' : ag.confirmado_via === 'manual' ? ' pela equipe' : ''
    const d = ag.confirmado_em ? new Date(ag.confirmado_em) : null
    return `Presença confirmada${via}${d && !isNaN(d.getTime()) ? ` em ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${fmtHora(d)}` : ''}.`
  }
  if (cs === 'nao_confirmado') return 'Avisou que não poderá vir.'
  if (cs === 'reagendou') return 'Pediu para remarcar.'
  if (cs === 'erro_envio') return 'A mensagem de confirmação não foi entregue. Fale com o paciente por outro meio.'
  if (cs === 'pendente') return 'Mensagem de confirmação enviada, ainda sem resposta.'
  if (ag.lembrete_48h_enviado) return 'Lembrete de 48 horas enviado.'
  return null
}

/**
 * Quem falta confirmar, do maior risco de falta para o menor:
 * todos até o fim de amanhã, mais quem tem risco médio ou alto nos próximos 3 dias.
 */
export function faltaConfirmar(ags: any[], riscos: Map<string, RiscoFalta>, agora: Date): any[] {
  const fimDeAmanha = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 2).getTime()
  const limiteRisco = agora.getTime() + 3 * 864e5
  return ags.filter(a => {
    if (a.status !== 'agendado' || a.confirmacao_24h_status === 'confirmado') return false
    const t = new Date(a.data_hora).getTime()
    if (t < agora.getTime()) return false
    const r = riscos.get(a.id)
    return t < fimDeAmanha || (!!r && r.nivel !== 'baixo' && t < limiteRisco)
  }).sort((a, b) => (riscos.get(b.id)?.pontos || 0) - (riscos.get(a.id)?.pontos || 0) || a.data_hora.localeCompare(b.data_hora))
}
