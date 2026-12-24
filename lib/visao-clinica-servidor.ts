/** Monta a Visão da clínica no servidor. Conta; não lê prontuário, conversa nem nome de paciente. */
import { supabaseServidor as db } from '@/lib/servidor'
import { log } from '@/lib/logger'
import { ehApoio } from '@/lib/cargos'
import { recursoLiberado } from '@/lib/planos'
import { planoDaClinica } from '@/lib/planos-servidor'
import { saldoDaClinica } from '@/lib/creditos-servidor'
import { hojeSP } from '@/lib/atendimento/comum'
import { listarItens } from '@/lib/estoque/servidor'
import { janelasDoMes, mesSP, type Contagem, type VisaoClinica } from '@/lib/visao-clinica'

const contar = async (q: PromiseLike<{ count: number | null; error: any }>): Promise<number | null> => {
  const { count, error } = await q
  if (error) { log.warn('[visao-clinica]', error.message); return null }
  return count || 0
}
const quantos = (tabela: string) => db.from(tabela).select('id', { count: 'exact', head: true }) as any

export async function visaoDaClinica(clinicaId: string, agora = new Date()): Promise<VisaoClinica> {
  const dia = hojeSP(), hoje = new Date(dia + 'T00:00:00-03:00'), amanha = new Date(hoje.getTime() + 864e5), depois = new Date(hoje.getTime() + 2 * 864e5)
  const [{ data: equipe, error }, plano] = await Promise.all([
    db.from('medicos').select('id, nome, especialidade, foto_url, cargo').eq('clinica_id', clinicaId).eq('ativo', true).order('nome'),
    planoDaClinica(clinicaId),
  ])
  if (error) throw error
  const profissionais = ((equipe || []) as any[]).filter(m => !ehApoio(m.cargo)).map(({ cargo, ...m }) => m)
  const ids = profissionais.map(m => m.id)
  const tem = (r: Parameters<typeof recursoLiberado>[1]) => recursoLiberado(plano, r)

  // Sem ninguém que atende não há agenda para contar
  const meus = async (tabela: string, montar: (q: any) => any): Promise<number | null> => (ids.length ? contar(montar(quantos(tabela).in('medico_id', ids))) : 0)
  const ags = (status: string, de: Date, ate: Date) => meus('agendamentos', q => q.eq('status', status).gte('data_hora', de.toISOString()).lt('data_hora', ate.toISOString()))
  const contagem = async ({ de, ate }: { de: Date; ate: Date }): Promise<Contagem> => {
    const [realizados, faltas, novos] = await Promise.all([ags('realizado', de, ate), ags('faltou', de, ate),
      contar(quantos('pacientes').eq('clinica_id', clinicaId).gte('criado_em', de.toISOString()).lt('criado_em', ate.toISOString()))])
    return { realizados, faltas, novos }
  }
  const j = janelasDoMes(dia, agora)
  const meses = [-5, -4, -3, -2, -1, 0].map(d => ({ mes: mesSP(dia, d).mes, de: mesSP(dia, d).inicio, ate: mesSP(dia, d + 1).inicio }))

  const [doDia, pedidos, semConfirmacao, saidas, retornos, guias, assinar, estoque, atual, antes, porMes, creditos] = await Promise.all([
    ids.length ? db.from('agendamentos').select('id, data_hora, tipo, status, meet_link, medico_id, confirmacao_24h_enviada, confirmacao_24h_status')
      .in('medico_id', ids).gte('data_hora', hoje.toISOString()).lt('data_hora', amanha.toISOString()).order('data_hora') : { data: [], error: null },
    meus('agenda_publica_solicitacoes', q => q.in('status', ['aguardando_confirmacao', 'pendente']).gte('data_hora', new Date(agora.getTime() - 36e5).toISOString())),
    meus('agendamentos', q => q.in('status', ['agendado', 'confirmacao_enviada']).gte('data_hora', amanha.toISOString()).lt('data_hora', depois.toISOString())),
    tem('atendimento') ? contar(quantos('atendimentos').eq('clinica_id', clinicaId).eq('saida_status', 'pendente').gte('dia', new Date(hoje.getTime() - 14 * 864e5).toISOString().slice(0, 10))) : null,
    meus('retornos', q => q.in('status', ['pendente', 'lembrado']).lt('data_prevista', dia)),
    tem('tiss') ? meus('guias_tiss', q => q.in('status', ['glosada', 'paga_parcial'])) : null,
    meus('consultas', q => q.eq('assinatura', 'rascunho')),
    listarItens(clinicaId).catch(() => []),
    contagem(j.atual), contagem(j.antes),
    Promise.all(meses.map(async m => ({ mes: m.mes, realizados: await ags('realizado', m.de, m.ate) }))),
    saldoDaClinica(clinicaId).catch(() => null),
  ])
  if (doDia.error) throw doDia.error
  const itens = (estoque as any[]).filter(i => i.ativo !== false), comAlerta = (...a: string[]) => itens.filter(i => i.alertas.some((x: string) => a.includes(x))).length

  return {
    profissionais, hoje: ((doDia.data || []) as any[]).map(a => ({ ...a, motivo: null })),
    pendencias: { pedidos, semConfirmacao, saidas, retornos, guias, assinar, estoqueBaixo: itens.length ? comAlerta('zerado', 'abaixo_minimo') : null, estoqueVencendo: itens.length ? comAlerta('vence_7', 'vence_30', 'vencido') : null },
    mes: { atual, antes }, porMes, creditos,
  }
}
