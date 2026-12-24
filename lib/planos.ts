/**
 * Planos do Clinical 360: o que cada um libera e quantas pessoas cabem. O site, o menu, as telas e o
 * servidor leem daqui. Os créditos de IA estão em lib/creditos.ts. Contas antigas, sem plano, não têm limite.
 *
 * clinicas.plano: 'gratis' | 'solo' | 'clinica' | 'pro' | null
 * O superadmin muda o plano em /superadmin (ação change_plano).
 */
export type Recurso =
  | 'atendimento'   // recepção, fila, triagem, TV e totem
  | 'sofia'         // Sofia e automações no WhatsApp
  | 'tiss'          // faturamento de convênios
  | 'exames'        // análise de exames com IA
  | 'unidades'      // várias unidades na mesma conta

export const PLANO_GRATIS = {
  nome: 'Grátis',
  incluso: [
    'Agenda e cadastro de pacientes',
    '10 créditos de IA por mês (≈ 10 consultas com prontuário pela IA)',
    'Receitas Memed e documentos',
    'Teleconsulta',
    'Chat do WhatsApp (sem a Sofia)',
  ],
}

export const NOME_RECURSO: Record<Recurso, string> = {
  atendimento: 'Recepção, fila, triagem e TV',
  sofia: 'Sofia e automações no WhatsApp',
  tiss: 'Faturamento de convênios',
  exames: 'Análise de exames com IA',
  unidades: 'Várias unidades',
}

export const ehGratis = (plano?: string | null) => plano === 'gratis'

/** O que fica FORA de cada plano e quantas pessoas cabem na equipe (null = sem limite). `pessoas` conta quem atende e o apoio. */
const REGRAS: Record<string, { bloqueados: Recurso[]; profissionais: number | null; pessoas: number | null }> = {
  gratis: { bloqueados: ['atendimento', 'sofia', 'tiss', 'exames', 'unidades'], profissionais: 1, pessoas: 1 },
  solo: { bloqueados: ['atendimento', 'sofia', 'tiss', 'exames', 'unidades'], profissionais: 1, pessoas: 2 },   // quem atende e a secretária
  clinica: { bloqueados: ['exames', 'unidades'], profissionais: 3, pessoas: 10 },
  pro: { bloqueados: [], profissionais: 10, pessoas: null },
}
export const NOME_PLANO: Record<string, string> = { gratis: 'Grátis', solo: 'Solo', clinica: 'Clínica', pro: 'Pro' }

export function recursoLiberado(plano: string | null | undefined, r: Recurso) {
  return !REGRAS[plano || '']?.bloqueados.includes(r)
}

/** Cabe mais uma pessoa na equipe? Devolve o recado para a tela, ou null se cabe. `extras`: profissionais adicionais comprados. */
export function semVaga(plano: string | null | undefined, equipe: { cargo?: string | null }[], cargoNovo: string, extras = 0): string | null {
  const r = REGRAS[plano || '']
  if (!r) return null
  const apoio = (c?: string | null) => c === 'recepcionista' || c === 'enfermagem'
  const atendem = equipe.filter(m => !apoio(m.cargo)).length, nome = NOME_PLANO[plano!]
  if (!apoio(cargoNovo) && r.profissionais !== null && atendem >= r.profissionais + extras) {
    return `O plano ${nome} vai até ${r.profissionais + extras === 1 ? '1 profissional' : `${r.profissionais + extras} profissionais`}. Para cadastrar mais, mude de plano em Plano e créditos.`
  }
  if (r.pessoas !== null && equipe.length >= r.pessoas + extras) {
    return `O plano ${nome} vai até ${r.pessoas + extras === 1 ? '1 pessoa' : `${r.pessoas + extras} pessoas`} na equipe. Para cadastrar mais, mude de plano em Plano e créditos.`
  }
  return null
}

/** Rotas do app que cada recurso cobre (para o menu e o aviso de "plano completo"). */
export const ROTAS_RECURSO: Record<string, Recurso> = {
  '/atendimento': 'atendimento', '/gestao': 'atendimento',
  '/faturamento': 'tiss',
  '/exames': 'exames',
}

export function recursoDaRota(pathname: string): Recurso | null {
  const r = Object.keys(ROTAS_RECURSO).find(p => pathname === p || pathname.startsWith(p + '/'))
  return r ? ROTAS_RECURSO[r] : null
}

/** Primeiro dia do mês corrente (fuso de São Paulo) em ISO, para contar o uso do mês. */
export function inicioDoMesSP(agora = new Date()) {
  const [a, m] = agora.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).split('-')
  return new Date(`${a}-${m}-01T00:00:00-03:00`).toISOString()
}

/** Planos pagos (mesmos valores da página inicial). A compra hoje vira um pedido para a equipe liberar. */
export type PlanoPago = { id: 'solo' | 'clinica' | 'pro'; nome: string; para: string; mensal: string; anualMes: string; creditos: number; destaque?: boolean; itens: string[] }
export const PLANOS_PAGOS: PlanoPago[] = [
  { id: 'solo', nome: 'Solo', para: 'Para quem atende sozinho', mensal: '297', anualMes: '267', creditos: 250,
    itens: ['1 profissional', 'Prontuário pela IA, receitas Memed e documentos', 'Agenda, agenda online e teleconsulta', 'Portal do paciente e confirmação pelo WhatsApp', 'Suporte por email'] },
  { id: 'clinica', nome: 'Clínica', para: 'Para clínicas com equipe', mensal: '597', anualMes: '537', creditos: 400, destaque: true,
    itens: ['Até 3 profissionais e 10 usuários', 'Recepção, fila, triagem, TV e totem', 'Sofia no WhatsApp', 'Convênios (TISS) com recurso de glosa', 'Relatórios por profissional', 'Suporte pelo WhatsApp'] },
  { id: 'pro', nome: 'Pro', para: 'Clínicas maiores e redes', mensal: '999', anualMes: '899', creditos: 1000,
    itens: ['Até 10 profissionais e usuários ilimitados', 'Várias unidades na mesma conta', 'Análise de exames com IA', 'Tudo do plano Clínica', 'Suporte prioritário'] },
]
