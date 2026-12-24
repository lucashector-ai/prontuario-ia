'use client'
/**
 * Chamadas das telas de recepção, consultório, painel e configuração.
 *
 * Com ?demo=1 tudo roda no navegador (localStorage), inclusive entre abas:
 * chamar no consultório de uma aba faz a TV de outra aba (/painel/demo?demo=1) falar.
 */
import {
  comPeca, hojeSP, nomeMinimo, nomeNoPainel, ordenarFila, prefixoSenha, prioridadePelaIdade,
  type Atendimento, type Consultorio, type Esperado, type Pecas, type Prioridade, type Setor,
} from './comum'
import { ehDemo } from '@/lib/demo'
import { consultasDemo, pacienteDemo } from '@/lib/demo-dados'
export { ehDemo }


export type Saida = Atendimento & {
  saida_status?: 'pendente' | 'resolvida' | null; saida_obs?: string | null; saida_itens?: string[] | null; retorno_id?: string | null
  retorno?: { id: string; data_prevista: string; motivo: string | null; status: string; agendamento_id: string | null } | null
}
export type SenhaBalcao = { id: string; senha: string; prioridade: Prioridade; motivo: string | null; status: 'aguardando' | 'chamado'; criado_em: string; chamado_em: string | null; guiche: string | null; origem: string; setor_id?: string | null }
export type AvisoTV = { id: string; tipo: string; texto: string; expira_em: string; medico_id: string | null }
export type Fila = { dia: string; atendimentos: Atendimento[]; esperados: Esperado[]; medicos: { id: string; nome: string; consultorio_id: string | null }[]; saidas?: Saida[]; balcao?: SenhaBalcao[]; avisos?: AvisoTV[]; pecas: Pecas }

/** Aviso que aparece no canto da tela (usado pelo modo demonstração; no real vem das notificações). */
export const EVENTO_AVISO = 'c360:aviso'
export type AvisoTela = { id: string; tipo?: string | null; titulo: string; descricao?: string | null; link?: string | null }
export const avisarNaTela = (a: AvisoTela) => { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_AVISO, { detail: a })) }
/** pecas_da_sala: médico sem clínica, que escolhe TV, totem, triagem e avisos em cada sala de espera. */
export type Config = { setores: Setor[]; consultorios: Consultorio[]; pecas: Pecas; pecas_da_sala?: boolean }
export type Chamada = { id: string; senha: string; nome_exibicao: string | null; local: string; criado_em: string }
export type DadosPainel = { avisos?: string[]; setor: { nome: string; voz: boolean; mensagem: string | null }; clinica: { nome: string | null; logo_url: string | null }; chamadas: Chamada[] }
export type AcaoMudar = 'iniciar' | 'finalizar' | 'ausente' | 'voltar_fila' | 'cancelar' | 'prioridade'

export class ErroApi extends Error {
  constructor(msg: string, public faltaMigration = false) { super(msg) }
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) } })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new ErroApi(d.error || 'Não foi possível concluir. Tente de novo.', !!d.falta_migration)
  return d as T
}
const post = <T,>(url: string, corpo: any, metodo = 'POST') => api<T>(url, { method: metodo, body: JSON.stringify(corpo) })

// ── Fila ─────────────────────────────────────────────────────────────────────

export async function carregarFila(medicoId?: string | null): Promise<Fila> {
  if (ehDemo()) return demo.fila(medicoId)
  return api<Fila>('/api/atendimento' + (medicoId ? `?medico_id=${medicoId}` : ''))
}

export async function checkin(p: { agendamento_id?: string; paciente_id?: string; medico_id?: string; prioridade?: Prioridade }) {
  if (ehDemo()) return demo.checkin(p)
  return post<{ atendimento: Atendimento; ja_existia: boolean }>('/api/atendimento', { acao: 'checkin', ...p })
}

export async function chamar(p: { medico_id: string; consultorio_id: string | null; atendimento_id?: string; rechamar?: boolean }) {
  if (ehDemo()) return demo.chamar(p)
  return post<{ atendimento: Atendimento | null; fila_vazia: boolean }>('/api/atendimento', { acao: 'chamar', ...p })
}

export type ExtraMudar = { prioridade?: Prioridade; retorno?: { dias: number; motivo?: string } | null; saida?: { itens: string[]; obs?: string } | null }
export async function mudar(id: string, para: AcaoMudar, extra: ExtraMudar = {}) {
  if (ehDemo()) return demo.mudar(id, para, extra)
  return post<{ atendimento: Atendimento }>('/api/atendimento', { acao: 'mudar', id, para, ...extra })
}

// ── Recepção: paciente novo, dados, falta, lista de espera ──────────────────

export type PacienteResumo = { id: string; nome: string; telefone: string | null; cpf?: string | null; data_nascimento: string | null; convenio?: string | null }

export async function novoPaciente(d: { nome: string; telefone?: string; cpf?: string; data_nascimento?: string; convenio?: string; medico_id?: string }) {
  if (ehDemo()) {
    const p = { id: 'demo-pac-n' + Date.now(), nome: d.nome, telefone: d.telefone || null, cpf: d.cpf || null, data_nascimento: d.data_nascimento || null, convenio: d.convenio || null }
    PACIENTES_EXTRA.push(p as any)
    return { paciente: p as PacienteResumo, ja_existia: false }
  }
  return post<{ paciente: PacienteResumo; ja_existia: boolean }>('/api/atendimento', { acao: 'novo_paciente', ...d })
}

export async function atualizarPaciente(pacienteId: string, d: Partial<Record<'telefone' | 'cpf' | 'data_nascimento' | 'convenio' | 'nr_carteirinha', string>>) {
  if (ehDemo()) return { ok: true }
  return post<{ ok: true }>('/api/atendimento', { acao: 'atualizar_paciente', paciente_id: pacienteId, ...d })
}

export async function marcarFalta(agendamentoId: string) {
  if (ehDemo()) {
    const e = demo.estado(); e.esperados = e.esperados.filter(x => x.id !== agendamentoId); demo.gravar(e); return { ok: true }
  }
  return post<{ ok: true }>('/api/atendimento', { acao: 'faltou', agendamento_id: agendamentoId })
}

export async function entrarListaEspera(d: { medico_id: string; paciente_id?: string; nome: string; telefone?: string | null; preferencia_periodo: string; observacao?: string }) {
  if (ehDemo()) return { ok: true }
  return post('/api/lista-espera', { ...d, tipo: 'consulta', preferencia_dias: [1, 2, 3, 4, 5], prioridade: 0 })
}

export type Ficha = {
  paciente: { id: string; nome: string; telefone: string | null; data_nascimento: string | null; sexo: string | null; convenio: string | null; alergias: string | null; comorbidades: string | null; medicamentos_uso: string | null }
  consultas: { id: string; criado_em: string; data_hora: string | null; avaliacao: string | null; diagnostico_principal: string | null; plano: string | null; cids: any }[]
  agendamento: { motivo: string | null; tipo: string | null; pre_consulta_contexto: string | null } | null
}

export async function carregarFicha(pacienteId: string, agendamentoId?: string | null): Promise<Ficha> {
  if (ehDemo()) {
    await espera()
    const e = demo.estado()
    const p = [...e.esperados.map(x => x.paciente), ...PACIENTES_EXTRA].find(x => x?.id === pacienteId)
    const dias = (n: number) => new Date(Date.now() - n * 864e5).toISOString()
    return {
      paciente: { id: pacienteId, nome: p?.nome || 'Paciente', telefone: null, data_nascimento: p?.data_nascimento || null, sexo: null, convenio: 'Unimed', alergias: 'Dipirona', comorbidades: 'Hipertensão arterial', medicamentos_uso: 'Losartana 50 mg 1x/dia' },
      consultas: [
        { id: 'd1', criado_em: dias(42), data_hora: null, avaliacao: 'Hipertensão arterial controlada. Solicitados exames de rotina.', diagnostico_principal: 'Hipertensão essencial', plano: 'Manter losartana. Retorno com exames.', cids: [{ codigo: 'I10', descricao: 'Hipertensão essencial' }] },
        { id: 'd2', criado_em: dias(160), data_hora: null, avaliacao: 'Cefaleia tensional.', diagnostico_principal: 'Cefaleia tensional', plano: 'Analgesia e higiene do sono.', cids: [{ codigo: 'G44.2', descricao: 'Cefaleia tensional' }] },
      ],
      agendamento: { motivo: 'Retorno com exames', tipo: 'retorno', pre_consulta_contexto: 'Diz que a pressão tem ficado em 13x8. Dor de cabeça leve 2x na semana. Trouxe os exames de sangue.' },
    }
  }
  const q = new URLSearchParams({ ficha: pacienteId, ...(agendamentoId ? { agendamento_id: agendamentoId } : {}) })
  return api<Ficha>('/api/atendimento?' + q)
}

export async function definirConsultorio(medicoId: string, consultorioId: string) {
  if (ehDemo()) { const e = demo.estado(); const m = e.medicos.find(x => x.id === medicoId); if (m) m.consultorio_id = consultorioId; demo.gravar(e); return { ok: true } }
  return post<{ ok: true }>('/api/atendimento', { acao: 'definir_consultorio', medico_id: medicoId, consultorio_id: consultorioId })
}

export async function resolverSaida(id: string) {
  if (ehDemo()) { const e = demo.estado(); e.saidas = (e.saidas || []).filter(x => x.id !== id); demo.gravar(e); return { ok: true } }
  return post<{ ok: true }>('/api/atendimento', { acao: 'resolver_saida', id })
}

export async function whatsappRetorno(id: string) {
  if (ehDemo()) { await espera(); return { ok: true } }
  return post<{ ok: true }>('/api/atendimento', { acao: 'whatsapp_retorno', id })
}

// ── Recados na TV e atraso do médico ────────────────────────────────────────

export async function avisarAtraso(medicoId: string, minutos: number) {
  if (ehDemo()) {
    const e = demo.estado(); const m = e.medicos.find(x => x.id === medicoId)
    e.avisos = [...(e.avisos || []).filter(a => !(a.tipo === 'atraso' && a.medico_id === medicoId)), { id: 'demo-av-' + Date.now(), tipo: 'atraso', medico_id: medicoId, texto: `${m?.nome || 'O médico'} está com um pequeno atraso. Agradecemos a compreensão.`, expira_em: new Date(Date.now() + Math.max(60, minutos * 2) * 60e3).toISOString() }]
    demo.gravar(e)
    avisarNaTela({ id: 'demo-atraso-' + Date.now(), tipo: 'atraso_medico', titulo: `${m?.nome} vai atrasar ~${minutos} min`, descricao: e.pecas.tv ? 'O recado já está na TV da sala de espera.' : 'Avise quem perguntar.', link: '/recepcao?demo=1' })
    return { minutos }
  }
  return post<{ minutos: number }>('/api/atendimento', { acao: 'atraso', medico_id: medicoId, minutos })
}
export async function encerrarAtraso(medicoId: string) {
  if (ehDemo()) { const e = demo.estado(); e.avisos = (e.avisos || []).filter(a => !(a.tipo === 'atraso' && a.medico_id === medicoId)); demo.gravar(e); return { ok: true } }
  return post<{ ok: true }>('/api/atendimento', { acao: 'encerrar_atraso', medico_id: medicoId })
}
export async function publicarRecado(texto: string, horas: number) {
  if (ehDemo()) { const e = demo.estado(); e.avisos = [...(e.avisos || []), { id: 'demo-av-' + Date.now(), tipo: 'recado', medico_id: null, texto, expira_em: new Date(Date.now() + horas * 3600e3).toISOString() }]; demo.gravar(e); return { ok: true } }
  return post<{ ok: true }>('/api/atendimento', { acao: 'recado', texto, horas })
}
export async function retirarAviso(id: string) {
  if (ehDemo()) { const e = demo.estado(); e.avisos = (e.avisos || []).filter(a => a.id !== id); demo.gravar(e); return { ok: true } }
  return post<{ ok: true }>('/api/atendimento', { acao: 'retirar_aviso', id })
}

// ── Balcão (senhas de quem chega sem horário) ───────────────────────────────

export async function chamarBalcao(p: { id?: string; guiche?: string }) {
  if (ehDemo()) return demo.chamarBalcao(p)
  return post<{ senha: SenhaBalcao | null; fila_vazia: boolean }>('/api/atendimento', { acao: 'chamar_balcao', ...p })
}
export async function concluirBalcao(id: string, status: 'atendido' | 'desistiu') {
  if (ehDemo()) { const e = demo.estado(); e.balcao = (e.balcao || []).filter(x => x.id !== id); demo.gravar(e); return { ok: true } }
  return post<{ ok: true }>('/api/atendimento', { acao: 'concluir_balcao', id, status })
}
export async function senhaBalcao(prioridade: Prioridade) {
  if (ehDemo()) return demo.senhaBalcao(prioridade)
  return post<{ senha: string; na_frente: number }>('/api/atendimento', { acao: 'senha_balcao', prioridade })
}

// ── Totem (público, pelo link do totem) ──────────────────────────────────────

export type AgendamentoTotem = { id: string; hora: string; medico: string | null; paciente: string | null; senha: string | null }
const totemApi = <T,>(token: string, corpo?: any) => token === 'demo' || ehDemo()
  ? null
  : api<T>(`/api/totem/${encodeURIComponent(token)}`, corpo ? { method: 'POST', body: JSON.stringify(corpo) } : undefined)

export async function totemDados(token: string) {
  return (await totemApi<{ setor: string; clinica: string | null; logo_url: string | null }>(token)) || { setor: 'Recepção', clinica: 'Clínica Demonstração', logo_url: null }
}
export async function totemBuscar(token: string, cpf: string) {
  const r = totemApi<{ agendamentos: AgendamentoTotem[] }>(token, { acao: 'buscar', cpf })
  if (r) return r
  await espera()
  const e = demo.estado()
  const comCheckin = new Map(e.atendimentos.filter(a => a.agendamento_id).map(a => [a.agendamento_id, a.senha]))
  const ag = e.esperados[0]
  return { agendamentos: ag ? [{ id: ag.id, hora: new Date(ag.data_hora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), medico: ag.medico?.nome || null, paciente: nomeMinimo(ag.paciente?.nome), senha: comCheckin.get(ag.id) || null }] : [] }
}
export async function totemCheckin(token: string, cpf: string, agendamentoId: string, prioridade: Prioridade | null) {
  const r = totemApi<{ senha: string; ja_existia: boolean; medico: string | null; nome: string | null; prioridade: Prioridade }>(token, { acao: 'checkin', cpf, agendamento_id: agendamentoId, prioridade })
  if (r) return r
  const { atendimento: a, ja_existia } = await demo.checkin({ agendamento_id: agendamentoId, prioridade: prioridade || undefined })
  return { senha: a.senha, ja_existia, medico: a.medico?.nome || null, nome: nomeMinimo(a.paciente?.nome), prioridade: a.prioridade }
}
export async function totemSenha(token: string, prioridade: Prioridade, motivo: string) {
  const r = totemApi<{ senha: string; na_frente: number }>(token, { acao: 'senha', prioridade, motivo })
  if (r) return r
  return demo.senhaBalcao(prioridade)
}

// ── Painel do gestor ─────────────────────────────────────────────────────────

export type Indicadores = {
  periodo: { de: string; ate: string }
  resumo: {
    chegadas: number; atendidos: number; esperaMedia: number | null; esperaMediana: number | null; consultaMedia: number | null
    agendados: number; faltas: number; taxaFaltas: number | null; naoAtenderamChamada: number
    retornosPedidos: number; retornosAgendados: number; saidasPendentes: number; balcaoSenhas: number; balcaoEspera: number | null
  }
  porHora: { hora: number; chegadas: number; esperaMedia: number | null }[]
  porDiaSemana: { dia: number; chegadas: number }[]
  porOrigem: Record<string, number>
  porRisco: Record<string, number>
  porPrioridade: Record<string, number>
  porMedico: { id: string; nome: string; atendidos: number; espera: number | null; consulta: number | null; faltas: number; agendados: number; retornos: number }[]
  pico: number | null
}

export async function carregarIndicadores(p: { de: string; ate: string; medico_id?: string }): Promise<Indicadores | null> {
  if (ehDemo()) {
    await espera()
    const dias = Math.max(1, Math.round((new Date(p.ate).getTime() - new Date(p.de).getTime()) / 864e5) + 1)
    const k = (n: number) => Math.round(n * dias)
    const curva = [2, 6, 11, 13, 9, 4, 3, 7, 10, 8, 5, 3, 1, 0, 0, 0, 0]
    const esperas = [8, 12, 22, 31, 24, 14, 11, 18, 26, 21, 13, 9, 6, null, null, null, null]
    return {
      periodo: { de: p.de, ate: p.ate },
      resumo: { chegadas: k(82), atendidos: k(76), esperaMedia: 19, esperaMediana: 15, consultaMedia: 17, agendados: k(88), faltas: k(9), taxaFaltas: 10, naoAtenderamChamada: k(2), retornosPedidos: k(31), retornosAgendados: k(24), saidasPendentes: 3, balcaoSenhas: k(14), balcaoEspera: 6 },
      porHora: curva.map((c, i) => ({ hora: i + 6, chegadas: k(c), esperaMedia: esperas[i] })),
      porDiaSemana: [0, 1, 2, 3, 4, 5, 6].map(d => ({ dia: d, chegadas: d === 0 ? 0 : k([0, 18, 16, 14, 17, 12, 5][d]) })),
      porOrigem: { recepcao: k(48), whatsapp: k(17), totem: k(11), encaixe: k(6) },
      porRisco: { azul: k(20), verde: k(38), amarelo: k(14), laranja: k(4), vermelho: k(1) },
      porPrioridade: { normal: k(61), prioritario: k(17), prioritario_80: k(3), doador: k(1) },
      porMedico: [
        { id: 'demo-medico', nome: 'Dra. Helena Duarte', atendidos: k(41), espera: 24, consulta: 19, faltas: k(5), agendados: k(47), retornos: k(18) },
        { id: 'demo-medico-2', nome: 'Dr. Marcos Vieira', atendidos: k(35), espera: 13, consulta: 15, faltas: k(4), agendados: k(41), retornos: k(13) },
      ],
      pico: 9,
    }
  }
  const q = new URLSearchParams({ de: p.de, ate: p.ate, ...(p.medico_id ? { medico_id: p.medico_id } : {}) })
  const r = await api<Indicadores | { vazio: true }>('/api/atendimento/gestao?' + q)
  return 'vazio' in r ? null : r
}

// ── Triagem ──────────────────────────────────────────────────────────────────

export type Triagem = {
  id: string; criado_em: string; risco: string; queixa: string | null; observacoes: string | null
  pa_sistolica: number | null; pa_diastolica: number | null; fc: number | null; fr: number | null; temperatura: number | null
  spo2: number | null; glicemia: number | null; peso: number | null; altura: number | null; dor: number | null
}

export async function chamarTriagem(p: { consultorio_id: string | null; atendimento_id?: string; rechamar?: boolean }) {
  if (ehDemo()) return demo.chamarTriagem(p)
  return post<{ atendimento: Atendimento | null; fila_vazia: boolean }>('/api/atendimento', { acao: 'chamar_triagem', ...p })
}

export async function registrarTriagem(id: string, dados: Record<string, any>) {
  if (ehDemo()) return demo.registrarTriagem(id, dados)
  return post<{ atendimento: Atendimento }>('/api/atendimento', { acao: 'triagem', id, dados })
}

export async function carregarTriagem(atendimentoId: string): Promise<Triagem | null> {
  if (ehDemo()) { const t = demo.estado().triagens?.[atendimentoId]; return t || null }
  return (await api<{ triagem: Triagem | null }>('/api/atendimento?triagem=' + encodeURIComponent(atendimentoId))).triagem
}

// ── Ficha 360 (gaveta do paciente, abre de qualquer tela) ───────────────────

export type Ficha360 = {
  paciente: Record<string, any> & { id: string; nome: string }
  consultas: { id: string; criado_em: string; data_hora: string | null; medico: string | null; subjetivo: string | null; avaliacao: string | null; plano: string | null; diagnostico_principal: string | null; cids: any }[]
  agendamentos: { id: string; data_hora: string; status: string; tipo: string | null; motivo: string | null; medico: string | null }[]
  retornos: { id: string; data_prevista: string; status: string; motivo: string | null; medico: string | null; criado_em: string }[]
  atendimentos: { id: string; dia: string; senha: string; status: string; chegada_em: string; chamado_em: string | null; inicio_em: string | null; fim_em: string | null; medico: string | null }[]
  resumo: { consultas: number; faltas: number; comparecimento: number | null; ultima_consulta: string | null; proximo: { data_hora: string; medico: string | null; motivo: string | null } | null }
}

export const EVENTO_FICHA = 'c360:abrir-ficha'
/** Abre a ficha do paciente por cima da tela atual. */
export const abrirFicha = (pacienteId: string | null | undefined) => {
  if (pacienteId && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_FICHA, { detail: pacienteId }))
}

export async function carregarFicha360(pacienteId: string): Promise<Ficha360> {
  if (ehDemo()) {
    await espera()
    const e = demo.estado()
    const p: any = [...e.esperados.map(x => x.paciente), ...PACIENTES_EXTRA].find(x => x?.id === pacienteId) || { id: pacienteId, nome: 'Paciente' }
    const d = (n: number, h = 10) => { const x = new Date(Date.now() - n * 864e5); x.setHours(h, 0, 0, 0); return x.toISOString() }
    // Pacientes fictícios compartilhados (lib/demo-dados.ts): mesmos dados na lista, na busca e na ficha
    const pd = pacienteDemo(pacienteId)
    return {
      paciente: pd
        ? { id: pd.id, nome: pd.nome, data_nascimento: pd.data_nascimento, cpf: pd.cpf, telefone: pd.telefone, email: pd.email, convenio: pd.convenio, nr_carteirinha: pd.convenio ? '0012345678' : null, alergias: pd.alergias, comorbidades: pd.comorbidades, medicamentos_uso: pd.medicamentos_uso, cidade: pd.cidade }
        : { ...p, cpf: '000.000.000-00', telefone: '(11) 90000-0000', email: 'paciente@exemplo.com.br', convenio: 'Unimed', nr_carteirinha: '0012345678', alergias: 'Dipirona', comorbidades: 'Hipertensão arterial', medicamentos_uso: 'Losartana 50 mg 1x/dia', cidade: 'São Paulo' },
      consultas: pd ? consultasDemo(pd).map(c => ({ id: c.id, criado_em: c.criado_em, data_hora: null, medico: 'Dra. Helena Duarte', subjetivo: c.subjetivo, avaliacao: c.avaliacao, plano: c.plano, diagnostico_principal: c.diagnostico_principal, cids: c.cids.map(x => ({ codigo: x.codigo })) })) : [
        { id: 'c1', criado_em: d(42), data_hora: null, medico: 'Dra. Helena Duarte', subjetivo: null, avaliacao: 'Hipertensão controlada.', plano: 'Manter losartana. Retorno com exames.', diagnostico_principal: 'Hipertensão essencial', cids: [{ codigo: 'I10' }] },
        { id: 'c2', criado_em: d(160), data_hora: null, medico: 'Dra. Helena Duarte', subjetivo: null, avaliacao: 'Cefaleia tensional.', plano: 'Analgesia e higiene do sono.', diagnostico_principal: 'Cefaleia tensional', cids: [{ codigo: 'G44.2' }] },
      ],
      agendamentos: [
        { id: 'a0', data_hora: d(-12, 9), status: 'agendado', tipo: 'retorno', motivo: 'Retorno com exames', medico: 'Dra. Helena Duarte' },
        { id: 'a1', data_hora: d(42), status: 'realizado', tipo: 'consulta', motivo: 'Rotina', medico: 'Dra. Helena Duarte' },
        { id: 'a2', data_hora: d(95), status: 'faltou', tipo: 'retorno', motivo: 'Retorno', medico: 'Dra. Helena Duarte' },
        { id: 'a3', data_hora: d(160), status: 'realizado', tipo: 'consulta', motivo: 'Dor de cabeça', medico: 'Dra. Helena Duarte' },
      ],
      retornos: [{ id: 'r1', data_prevista: d(-12).slice(0, 10), status: 'agendado', motivo: 'Trazer exames', medico: 'Dra. Helena Duarte', criado_em: d(42) }],
      atendimentos: [{ id: 't1', dia: d(42).slice(0, 10), senha: 'A007', status: 'finalizado', chegada_em: d(42, 9), chamado_em: d(42, 10), inicio_em: d(42, 10), fim_em: d(42, 11), medico: 'Dra. Helena Duarte' }],
      resumo: { consultas: 2, faltas: 1, comparecimento: 67, ultima_consulta: d(42), proximo: { data_hora: d(-12, 9), medico: 'Dra. Helena Duarte', motivo: 'Retorno com exames' } },
    }
  }
  return api<Ficha360>('/api/atendimento?ficha360=' + encodeURIComponent(pacienteId))
}

// ── Configuração ─────────────────────────────────────────────────────────────

export async function carregarConfig(): Promise<Config> {
  if (ehDemo()) { const e = demo.estado(); return { setores: e.setores, consultorios: e.consultorios, pecas: e.pecas } }
  return api<Config>('/api/atendimento/config')
}
export async function salvarConfig(metodo: 'POST' | 'PATCH', corpo: any): Promise<{ item: any }> {
  if (ehDemo()) return demo.salvarConfig(metodo, corpo)
  return post('/api/atendimento/config', corpo, metodo)
}
/** Liga ou desliga senha, TV, totem, triagem ou avisos de chamada. */
export const salvarPeca = (peca: keyof Pecas, liga: boolean) => salvarConfig('PATCH', { tipo: 'pecas', peca, liga })
export async function excluirConfig(tipo: 'setor' | 'consultorio', id: string) {
  if (ehDemo()) return demo.excluirConfig(tipo, id)
  return api(`/api/atendimento/config?tipo=${tipo}&id=${id}`, { method: 'DELETE' })
}

// ── Painel ───────────────────────────────────────────────────────────────────

export async function carregarPainel(token: string): Promise<DadosPainel | null> {
  if (token === 'demo' || ehDemo()) return demo.painel()
  const r = await fetch(`/api/painel/${encodeURIComponent(token)}`, { cache: 'no-store' })
  if (r.status === 404) return null
  if (!r.ok) throw new Error('indisponivel')
  return r.json()
}

// Mudanças avisadas entre telas (a recepção atualiza quando o consultório chama, etc.)
export const EVENTO_FILA = 'c360:fila'
export const avisarFila = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_FILA)) }

// ── Demonstração ─────────────────────────────────────────────────────────────

type EstadoDemo = Fila & Config & { chamadas: (Chamada & { setor_id: string })[]; contador: Record<string, number>; saidas?: Saida[]; triagens?: Record<string, Triagem>; balcao?: SenhaBalcao[]; avisos?: AvisoTV[] }
const CHAVE = 'c360-demo-fila-v1'
// A demonstração mostra tudo ligado (menos a triagem); dá para desligar em Configurações, Clínica, Recepção
const PECAS_DEMO: Pecas = { senha: true, tv: true, totem: true, triagem: false, avisos: true }
const semSenha = <T extends { senha: string }>(p: Pecas, a: T): T => (p.senha ? a : { ...a, senha: '' })

const demo = {
  estado(): EstadoDemo {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null')
      if (salvo?.dia === hojeSP()) return { ...salvo, pecas: salvo.pecas || PECAS_DEMO }
    } catch {}
    const e = semente()
    this.gravar(e)
    return e
  },
  gravar(e: EstadoDemo) {
    try { localStorage.setItem(CHAVE, JSON.stringify(e)) } catch {}
    avisarFila()
  },
  async fila(medicoId?: string | null): Promise<Fila> {
    await espera()
    const e = this.estado()
    const so = <T extends { medico_id: string }>(l: T[]) => (medicoId ? l.filter(x => x.medico_id === medicoId) : l)
    const comCheckin = new Set(e.atendimentos.filter(a => a.status !== 'cancelado').map(a => a.agendamento_id))
    return { dia: e.dia, medicos: e.medicos, atendimentos: so(e.atendimentos).map(a => semSenha(e.pecas, a)), esperados: so(e.esperados).filter(x => !comCheckin.has(x.id)), pecas: e.pecas, saidas: medicoId ? [] : (e.saidas || []).map(a => semSenha(e.pecas, a)), balcao: medicoId ? [] : (e.balcao || []), avisos: (e.avisos || []).filter(a => a.expira_em > new Date().toISOString()) }
  },
  async checkin(p: { agendamento_id?: string; paciente_id?: string; medico_id?: string; prioridade?: Prioridade }) {
    await espera()
    const e = this.estado()
    e.atendimentos = e.atendimentos.filter(a => !(a.status === 'cancelado' && p.agendamento_id && a.agendamento_id === p.agendamento_id))
    const ja = e.atendimentos.find(a => p.agendamento_id && a.agendamento_id === p.agendamento_id)
    if (ja) return { atendimento: semSenha(e.pecas, ja), ja_existia: true }
    const ag = e.esperados.find(x => x.id === p.agendamento_id)
    const paciente = ag?.paciente || PACIENTES_EXTRA.find(x => x.id === p.paciente_id) || null
    const medicoId = ag?.medico_id || p.medico_id || e.medicos[0].id
    const prioridade = p.prioridade || prioridadePelaIdade(paciente?.data_nascimento)
    const pref = prefixoSenha(prioridade)
    e.contador[pref] = (e.contador[pref] || 0) + 1
    const med = e.medicos.find(m => m.id === medicoId)!
    const at: Atendimento = {
      id: 'demo-at-' + Date.now(), clinica_id: 'demo', medico_id: medicoId, paciente_id: paciente?.id || null,
      agendamento_id: ag?.id || null, setor_id: e.setores[0]?.id || null, consultorio_id: med.consultorio_id, dia: e.dia,
      senha: pref + String(e.contador[pref]).padStart(3, '0'), status: e.pecas.triagem && e.setores[0]?.usa_triagem !== false ? 'aguardando_triagem' : 'aguardando', prioridade,
      origem: ag ? 'recepcao' : 'encaixe', horario_previsto: ag?.data_hora || null, chegada_em: new Date().toISOString(),
      chamado_em: null, chamadas: 0, inicio_em: null, fim_em: null, observacao: null,
      paciente, medico: { id: med.id, nome: med.nome }, consultorio: e.consultorios.find(c => c.id === med.consultorio_id) || null,
    }
    e.atendimentos.push(at)
    this.gravar(e)
    return { atendimento: semSenha(e.pecas, at), ja_existia: false }
  },
  async chamar(p: { medico_id: string; consultorio_id: string | null; atendimento_id?: string; rechamar?: boolean }) {
    await espera()
    const e = this.estado()
    const consultorio = e.consultorios.find(c => c.id === p.consultorio_id) || null
    const med = e.medicos.find(m => m.id === p.medico_id)
    if (med && consultorio) med.consultorio_id = consultorio.id
    const at = p.atendimento_id
      ? e.atendimentos.find(a => a.id === p.atendimento_id)
      : ordenarFila(e.atendimentos.filter(a => a.medico_id === p.medico_id && a.status === 'aguardando'))[0]
    if (!at) return { atendimento: null, fila_vazia: true }
    Object.assign(at, { status: 'chamado', chamado_em: new Date().toISOString(), chamadas: at.chamadas + 1, consultorio_id: consultorio?.id || at.consultorio_id, consultorio: consultorio ? { id: consultorio.id, nome: consultorio.nome } : at.consultorio })
    const setor = e.setores.find(s => s.id === (consultorio?.setor_id || at.setor_id)) || e.setores[0]
    if (e.pecas.tv && setor) e.chamadas.unshift({ id: 'demo-ch-' + Date.now(), setor_id: setor.id, senha: at.senha, nome_exibicao: nomeNoPainel(at.paciente?.nome, setor.painel_exibicao), local: at.consultorio?.nome || 'Consultório', criado_em: new Date().toISOString() })
    else avisoDeChamadaDemo(at, at.medico?.nome || 'O médico', at.consultorio?.nome)
    this.gravar(e)
    return { atendimento: semSenha(e.pecas, at), fila_vazia: false }
  },
  async mudar(id: string, para: AcaoMudar, extra: ExtraMudar) {
    await espera()
    const e = this.estado()
    const at = e.atendimentos.find(a => a.id === id)
    if (!at) throw new ErroApi('Atendimento não encontrado.')
    const agora = new Date().toISOString()
    if (para === 'prioridade' && extra.prioridade) at.prioridade = extra.prioridade
    if (para === 'iniciar') Object.assign(at, { status: 'em_atendimento', inicio_em: agora })
    if (para === 'finalizar') {
      Object.assign(at, { status: 'finalizado', fim_em: agora, inicio_em: at.inicio_em || agora })
      const itens = Array.from(new Set([...(extra.retorno?.dias ? ['retorno'] : []), ...(extra.saida?.itens || [])]))
      if (itens.length || extra.saida?.obs) {
        const d = new Date(); d.setDate(d.getDate() + (extra.retorno?.dias || 0))
        const saida: Saida = { ...at, saida_status: 'pendente', saida_itens: itens, saida_obs: extra.saida?.obs || null,
          retorno: extra.retorno?.dias ? { id: 'demo-ret-' + at.id, data_prevista: hojeSP(d), motivo: extra.retorno.motivo || null, status: 'pendente', agendamento_id: null } : null }
        e.saidas = [saida, ...(e.saidas || [])]
        avisarNaTela({ id: 'demo-aviso-' + at.id, tipo: 'saida_recepcao', titulo: `${at.paciente?.nome?.split(' ').slice(0, 2).join(' ')} saiu do consultório`,
          descricao: `${at.medico?.nome}: ${itens.map(i => i === 'retorno' ? `Retorno em ${extra.retorno!.dias} dias` : ({ exames: 'Entregar pedido de exames', receita: 'Entregar receita', atestado: 'Entregar atestado', procedimento: 'Agendar procedimento', encaminhamento: 'Entregar encaminhamento' } as Record<string, string>)[i] || i).join(' · ')}${extra.saida?.obs ? ` · “${extra.saida.obs}”` : ''}`, link: '/recepcao?demo=1' })
      }
    }
    if (para === 'ausente') at.status = 'ausente'
    if (para === 'voltar_fila') at.status = 'aguardando'
    if (para === 'cancelar') at.status = 'cancelado'
    this.gravar(e)
    return { atendimento: at }
  },
  async senhaBalcao(prioridade: Prioridade) {
    await espera()
    const e = this.estado()
    const pref = prioridade === 'normal' ? 'R' : 'RP'
    e.contador[pref] = (e.contador[pref] || 0) + 1
    const senha = pref + String(e.contador[pref]).padStart(3, '0')
    const na_frente = (e.balcao || []).filter(x => x.status === 'aguardando').length
    e.balcao = [...(e.balcao || []), { id: 'demo-bal-' + Date.now(), senha, prioridade, motivo: 'sem_horario', status: 'aguardando', criado_em: new Date().toISOString(), chamado_em: null, guiche: null, origem: 'totem' }]
    this.gravar(e)
    return { senha, na_frente }
  },
  async chamarBalcao(p: { id?: string; guiche?: string }) {
    await espera()
    const e = this.estado()
    const lista = e.balcao || []
    const s = p.id ? lista.find(x => x.id === p.id) : ordenarFila(lista.filter(x => x.status === 'aguardando').map(x => ({ ...x, horario_previsto: null, chegada_em: x.criado_em })))[0]
    if (!s) return { senha: null, fila_vazia: true }
    const alvo = lista.find(x => x.id === s.id)!
    Object.assign(alvo, { status: 'chamado', chamado_em: new Date().toISOString(), guiche: p.guiche || 'Recepção' })
    if (e.pecas.tv && e.setores[0]) e.chamadas.unshift({ id: 'demo-ch-' + Date.now(), setor_id: e.setores[0].id, senha: alvo.senha, nome_exibicao: null, local: alvo.guiche || 'Recepção', criado_em: new Date().toISOString() })
    this.gravar(e)
    return { senha: alvo, fila_vazia: false }
  },
  async chamarTriagem(p: { consultorio_id: string | null; atendimento_id?: string; rechamar?: boolean }) {
    await espera()
    const e = this.estado()
    const at = p.atendimento_id ? e.atendimentos.find(a => a.id === p.atendimento_id)
      : ordenarFila(e.atendimentos.filter(a => a.status === 'aguardando_triagem'))[0]
    if (!at) return { atendimento: null, fila_vazia: true }
    Object.assign(at, { status: 'em_triagem', chamado_em: new Date().toISOString(), chamadas: at.chamadas + 1 })
    const sala = e.consultorios.find(c => c.id === p.consultorio_id)
    const setor = e.setores[0]
    if (e.pecas.tv && setor) e.chamadas.unshift({ id: 'demo-ch-' + Date.now(), setor_id: setor.id, senha: at.senha, nome_exibicao: nomeNoPainel(at.paciente?.nome, setor.painel_exibicao), local: sala?.nome || 'Triagem', criado_em: new Date().toISOString() })
    else avisoDeChamadaDemo(at, 'A triagem', sala?.nome)
    this.gravar(e)
    return { atendimento: semSenha(e.pecas, at), fila_vazia: false }
  },
  async registrarTriagem(id: string, dados: Record<string, any>) {
    await espera()
    const e = this.estado()
    const at = e.atendimentos.find(a => a.id === id)
    if (!at) throw new ErroApi('Atendimento não encontrado.')
    Object.assign(at, { status: 'aguardando', risco: dados.risco })
    e.triagens = { ...(e.triagens || {}), [id]: { id: 'demo-tri-' + id, criado_em: new Date().toISOString(), ...dados } as any }
    if (dados.risco === 'vermelho' || dados.risco === 'laranja') avisarNaTela({ id: 'demo-tri-' + id, tipo: 'triagem_urgente', titulo: dados.risco === 'vermelho' ? `Emergência: ${at.paciente?.nome?.split(' ').slice(0, 2).join(' ')}. Atender agora.` : `Muito urgente: ${at.paciente?.nome?.split(' ').slice(0, 2).join(' ')}`, descricao: `Triagem ${dados.risco}${dados.queixa ? `, ${dados.queixa}` : ''}`, link: '/consultorio?demo=1' })
    this.gravar(e)
    return { atendimento: at }
  },
  async salvarConfig(metodo: 'POST' | 'PATCH', b: any) {
    const e = this.estado()
    if (b.tipo === 'pecas') {
      e.pecas = comPeca(e.pecas, b.peca, b.liga)
      if (b.liga && b.peca === 'triagem') e.setores.forEach(s => { s.usa_triagem = true })
      if (b.liga && b.peca === 'totem') e.setores.forEach(s => { s.totem_ativo = true })
      this.gravar(e)
      return { item: e.pecas }
    }
    const lista: any[] = b.tipo === 'setor' ? e.setores : e.consultorios
    let item: any
    if (metodo === 'POST') {
      item = b.tipo === 'setor'
        ? { id: 'demo-setor-' + Date.now(), nome: b.nome, ordem: lista.length, ativo: true, painel_token: 'demo', painel_exibicao: 'senha_nome', painel_voz: true, painel_mensagem: null, avisar_whatsapp: true, usa_triagem: e.pecas.triagem, totem_ativo: e.pecas.totem, totem_token: 'demo' }
        : { id: 'demo-cons-' + Date.now(), setor_id: b.setor_id, nome: b.nome, ordem: lista.length, ativo: true }
      lista.push(item)
    } else {
      item = lista.find(x => x.id === b.id)
      const { tipo, id, novo_link, ...resto } = b
      Object.assign(item, resto)
    }
    this.gravar(e)
    return { item }
  },
  async excluirConfig(tipo: 'setor' | 'consultorio', id: string) {
    const e = this.estado()
    if (tipo === 'setor') { e.setores = e.setores.filter(s => s.id !== id); e.consultorios = e.consultorios.filter(c => c.setor_id !== id) }
    else e.consultorios = e.consultorios.filter(c => c.id !== id)
    this.gravar(e)
    return { ok: true }
  },
  async painel(): Promise<DadosPainel | null> {
    const e = this.estado()
    if (!e.pecas.tv) return null
    const s = e.setores[0]
    return {
      avisos: (e.avisos || []).filter(a => a.expira_em > new Date().toISOString()).map(a => a.texto),
      setor: { nome: s?.nome || 'Recepção', voz: s?.painel_voz ?? true, mensagem: s?.painel_mensagem || 'Aguarde a chamada. Mantenha o celular por perto: avisamos pelo WhatsApp quando estiver chegando a sua vez.' },
      clinica: { nome: 'Clínica Demonstração', logo_url: null },
      chamadas: e.chamadas.filter(c => !s || c.setor_id === s.id).slice(0, 8).map(c => semSenha(e.pecas, c)),
    }
  },
}

const avisoDeChamadaDemo = (at: Atendimento, quem: string, local?: string | null) => avisarNaTela({
  id: 'demo-chamar-' + at.id + '-' + at.chamadas, tipo: 'paciente_chamado', titulo: `Chamar ${at.paciente?.nome?.split(' ').slice(0, 2).join(' ') || 'o próximo paciente'}`,
  descricao: `${quem} está esperando${local ? ` em ${local}` : ''}.`, link: '/atendimento/recepcao?demo=1',
})

const espera = () => new Promise(r => setTimeout(r, 180))

const PACIENTES_EXTRA = [
  { id: 'demo-pac-x1', nome: 'Rodrigo Teixeira Lima', telefone: null, data_nascimento: '1990-02-11' },
  { id: 'demo-pac-x2', nome: 'Lourdes Prado', telefone: null, data_nascimento: '1941-07-30' },
]
export const pacientesDemo = () => PACIENTES_EXTRA

function semente(): EstadoDemo {
  const dia = hojeSP()
  // Horários relativos ao momento da apresentação: os 2 primeiros acabaram de passar, o resto vem ao longo do dia
  // (antes eram fixos das 8h às 13h30 e, à tarde, a fila inteira aparecia "atrasada").
  const base = Math.floor((Date.now() - 45 * 60e3) / (30 * 60e3)) * 30 * 60e3
  const hora = (h: number, m = 0) => new Date(base + ((h - 8) * 60 + m) * 60e3).toISOString()
  const setores: Setor[] = [{ id: 'demo-setor-1', nome: 'Ambulatório, 2º andar', ordem: 0, ativo: true, painel_token: 'demo', painel_exibicao: 'senha_nome', painel_voz: true, painel_mensagem: null, avisar_whatsapp: true, totem_ativo: true, totem_token: 'demo' }]
  const consultorios: Consultorio[] = [1, 2, 3].map(n => ({ id: 'demo-cons-' + n, setor_id: 'demo-setor-1', nome: 'Consultório ' + n, ordem: n, ativo: true }))
  const medicos = [
    { id: 'demo-medico', nome: 'Dra. Helena Duarte', consultorio_id: 'demo-cons-1' },
    { id: 'demo-medico-2', nome: 'Dr. Marcos Vieira', consultorio_id: 'demo-cons-2' },
  ]
  const pac = (id: string, nome: string, nasc: string) => ({ id, nome, telefone: null, data_nascimento: nasc })
  const lista: [string, string, string, number, number, number][] = [
    ['Mariana Costa Ribeiro', '1988-04-12', 'Retorno com exames', 8, 0, 0],
    ['João Pereira Santos', '1957-09-03', 'Hipertensão', 8, 30, 0],
    ['Ana Beatriz Lima', '1995-12-20', 'Primeira consulta', 9, 0, 1],
    ['Antônia Ferreira', '1939-01-15', 'Retorno', 9, 30, 0],
    ['Carlos Eduardo Nunes', '1979-06-07', 'Dor lombar', 10, 0, 1],
    ['Fernanda Rocha Alves', '1992-03-28', 'Pré-natal', 10, 30, 0],
    ['Paulo Henrique Souza', '1966-11-02', 'Check-up', 11, 0, 1],
    ['Juliana Martins', '2001-08-19', 'Retorno', 13, 0, 0],
    ['Ricardo Alves Moreira', '1984-05-25', 'Primeira consulta', 13, 30, 1],
  ]
  const esperados: Esperado[] = lista.map(([nome, nasc, motivo, h, m, med], i) => ({
    id: 'demo-ag-' + i, data_hora: hora(h, m), medico_id: medicos[med].id, tipo: /Retorno/.test(motivo) ? 'retorno' : 'consulta',
    motivo, status: 'confirmado', paciente: pac('demo-pac-' + i, nome, nasc), medico: { id: medicos[med].id, nome: medicos[med].nome },
  }))
  return { dia, pecas: PECAS_DEMO, setores, consultorios, medicos, esperados, atendimentos: [], chamadas: [], contador: {} }
}
