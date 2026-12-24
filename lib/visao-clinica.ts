/** Visão da clínica (Início de quem administra): só contas e datas, sem banco. Testado em __tests__/visao-clinica.test.ts. */
import type { AgendamentoDia, LinhaDia } from '@/components/inicio/dia'
import type { Saldo } from '@/lib/creditos'

export type Contagem = { realizados: number | null; faltas: number | null; novos: number | null }
export type VisaoClinica = {
  profissionais: { id: string; nome: string; especialidade: string | null; foto_url: string | null }[]
  hoje: AgendamentoDia[]
  /** null = não se aplica ou não carregou: a linha não aparece */
  pendencias: Record<'pedidos' | 'semConfirmacao' | 'saidas' | 'retornos' | 'guias' | 'assinar' | 'estoqueBaixo' | 'estoqueVencendo', number | null>
  mes: { atual: Contagem; antes: Contagem }
  porMes: { mes: string; realizados: number | null }[]   // "2026-12", do mais antigo ao atual
  creditos: Saldo | null
}

const p2 = (n: number) => String(n).padStart(2, '0')
/** Início do mês em São Paulo, `delta` meses a partir do mês de `dia` ("2026-12-24"). */
export function mesSP(dia: string, delta = 0) {
  const [a, m] = dia.split('-').map(Number), total = a * 12 + (m - 1) + delta
  const mes = `${Math.floor(total / 12)}-${p2((total % 12) + 1)}`
  return { mes, inicio: new Date(`${mes}-01T00:00:00-03:00`) }
}

/** O mês até agora contra o mesmo pedaço do mês passado (dia 10 compara com dia 10, não com o mês cheio). */
export function janelasDoMes(dia: string, agora: Date) {
  const { inicio } = mesSP(dia), antes = mesSP(dia, -1).inicio
  return { atual: { de: inicio, ate: agora }, antes: { de: antes, ate: new Date(Math.min(antes.getTime() + (agora.getTime() - inicio.getTime()), inicio.getTime())) } }
}

export type LinhaProfissional = { id: string; nome: string; foto_url: string | null; agora: { texto: string; tom: 'info' | 'warning' | 'success' | 'neutral' } | null; atendidos: number; total: number; faltas: number; proximo: string | null }

/** Como está o dia de cada profissional. Quem tem gente primeiro; sem agenda hoje fica no fim. */
export function porProfissional(profs: VisaoClinica['profissionais'], linhas: LinhaDia[], temFila: boolean): LinhaProfissional[] {
  return profs.map((m): LinhaProfissional => {
    const meus = linhas.filter(l => l.medico_id === m.id && l.situacao.texto !== 'Cancelada')
    const na = (s: string) => meus.filter(l => l.atendimento?.status === s).length
    const esperando = na('aguardando') + na('aguardando_triagem') + na('em_triagem')
    const abertas = meus.filter(l => l.grupo === 'por_atender')
    const agora = !temFila ? null
      : na('em_atendimento') ? { texto: esperando ? `Em consulta, ${esperando} na espera` : 'Em consulta', tom: 'info' as const }
      : na('chamado') ? { texto: 'Chamando', tom: 'info' as const }
      : esperando ? { texto: `${esperando} na espera`, tom: 'warning' as const }
      : abertas.length ? { texto: 'Livre', tom: 'success' as const }
      : { texto: meus.length ? 'Encerrou o dia' : 'Sem agenda hoje', tom: 'neutral' as const }
    // "Próximo" é quem ainda vai chegar: quem já está na clínica aparece na coluna Agora
    const proximo = abertas.find(l => !l.atendimento && l.situacao.texto !== 'Não chegou' && l.situacao.tom !== 'danger')?.hora || null
    return { id: m.id, nome: m.nome, foto_url: m.foto_url, agora, atendidos: meus.filter(l => l.atendido).length, faltas: meus.filter(l => l.faltou).length, total: meus.length, proximo }
  }).sort((a, b) => Number(!a.total) - Number(!b.total) || a.nome.localeCompare(b.nome, 'pt-BR'))
}
