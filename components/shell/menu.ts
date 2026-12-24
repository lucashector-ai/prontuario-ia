import type { LucideIcon } from '@/components/icones'
import {
  LayoutDashboard, Calendar, Users, CirclePlus, Video, ScanSearch, Sparkles, MessageCircle, Undo2, ChartColumnBig, ReceiptText,
  LayoutTemplate, Hospital, UsersTwo, ClipboardList, CalendarCheck, UserRound, ConciergeBell, HeartPulse, Mic, BookA, Coins, Receipt,
  Building2, Package, Stethoscope, Settings2, Clock, Bell, ShieldCheck,
} from '@/components/icones'
import type { Perfil } from './usePerfil'

/** Menu da plataforma, em um lugar só: lateral, barra do celular, Configurações e busca (Ctrl K) leem daqui. */
export type ItemMenu = { href: string; label: string; icon: LucideIcon; busca?: string }
export type GrupoMenu = { id: string; label?: string; items: ItemMenu[] }

type Quem = Omit<Perfil, 'pronto' | 'usuario'>

export function gruposDoMenu(p: Quem): GrupoMenu[] {
  if (p.atendente) return [{ id: 'inicio', items: [{ href: '/chat', label: 'Mensagens', icon: MessageCircle }] }]
  const clinico = !p.apoio
  const g: GrupoMenu[] = [
    { id: 'inicio', items: [
      { href: '/dashboard', label: 'Início', icon: LayoutDashboard },
      { href: '/agenda', label: 'Agenda', icon: Calendar },
      ...(p.enfermagem ? [] : [{ href: '/chat', label: 'Mensagens', icon: MessageCircle, busca: 'chat whatsapp instagram messenger sofia' }]),
    ] },
    { id: 'atendimento', label: 'Atendimento', items: [
      // Primeiro o posto de cada um; depois a fila da clínica inteira
      ...(p.enfermagem ? [{ href: '/atendimento/triagem', label: 'Triagem', icon: HeartPulse, busca: 'sinais vitais' }]
        : clinico && !p.adminClinica && !p.gratis ? [{ href: '/atendimento/consultorio', label: 'Meu consultório', icon: Stethoscope, busca: 'chamar próximo' }] : []),
      { href: '/atendimento', label: 'Fila e salas', icon: ConciergeBell, busca: 'central recepção triagem senha painel tv totem' },
      ...(p.apoio || p.gestor ? [{ href: '/salas', label: 'Salas do dia', icon: Building2, busca: 'equipamentos' }] : []),
      ...(clinico ? [
        { href: '/nova-consulta', label: 'Nova consulta', icon: CirclePlus, busca: 'gravar prontuário' },
        { href: '/teleconsulta', label: 'Teleconsulta', icon: Video, busca: 'vídeo' },
        { href: '/exames', label: 'Exames', icon: ScanSearch, busca: 'analisar' },
        { href: '/ditado', label: 'Ditado', icon: Mic },
      ] : []),
    ] },
    { id: 'pacientes', label: 'Pacientes', items: [
      { href: '/pacientes', label: 'Pacientes', icon: Users },
      ...(p.enfermagem ? [] : [
        { href: '/retornos', label: 'Retornos', icon: Undo2, busca: 'reativação campanhas' },
        { href: '/orcamentos', label: 'Orçamentos', icon: Receipt },
        { href: '/formularios', label: 'Formulários', icon: ClipboardList, busca: 'anamnese consentimento' },
      ]),
    ] },
    { id: 'gestao', label: 'Clínica', items: [
      ...(p.enfermagem ? [] : [{ href: '/faturamento', label: 'Convênios', icon: ReceiptText, busca: 'tiss guias lotes faturamento' }]),
      ...(p.gestor || p.enfermagem ? [{ href: '/estoque', label: 'Estoque', icon: Package, busca: 'insumos validade' }] : []),
      ...(p.gestor && !p.gratis ? [{ href: '/gestao', label: 'Relatórios', icon: ChartColumnBig, busca: 'indicadores' }]
        : clinico ? [{ href: '/relatorios', label: 'Relatórios', icon: ChartColumnBig, busca: 'meus números' }] : []),
    ] },
  ]
  return g.filter(x => x.items.length)
}

/** Navegação de dentro de Configurações (coluna da esquerda). */
export function itensDeConfiguracao(p: Quem): ItemMenu[] {
  if (p.atendente) return []
  const clinico = !p.apoio
  return [
    ...(p.gestor ? [
      { href: '/minha-clinica', label: 'Clínica', icon: Hospital, busca: 'dados canais whatsapp sofia automações tv totem' },
      ...(p.gratis ? [] : [{ href: '/admin', label: 'Equipe e acessos', icon: UsersTwo }]),
    ] : []),
    ...(clinico ? [
      { href: '/configuracoes/agenda-publica', label: 'Agenda online', icon: CalendarCheck },
      { href: '/modelos-prontuario', label: 'Modelos de prontuário', icon: LayoutTemplate },
      { href: '/dicionario', label: 'Dicionário da IA', icon: BookA },
    ] : []),
    { href: '/planos', label: 'Plano e créditos', icon: Coins },
    { href: '/perfil', label: 'Meu perfil', icon: UserRound },
  ]
}

const ROTAS_CONFIG = ['/minha-clinica', '/admin', '/configuracoes', '/modelos-prontuario', '/dicionario', '/planos', '/perfil', '/lgpd']
export const ehConfiguracao = (pathname: string) => ROTAS_CONFIG.some(r => pathname === r || pathname.startsWith(r + '/'))

/** Barra do celular: os quatro lugares do dia a dia de cada perfil. */
export function atalhosDoCelular(p: Quem): ItemMenu[] {
  const todos = gruposDoMenu(p).flatMap(g => g.items)
  const pega = (...hrefs: string[]) => hrefs.map(h => todos.find(i => i.href === h)).filter(Boolean) as ItemMenu[]
  if (p.atendente) return todos
  if (p.gratis) return pega('/dashboard', '/agenda', '/pacientes', '/nova-consulta')
  if (p.enfermagem) return pega('/atendimento/triagem', '/atendimento', '/agenda', '/pacientes')
  if (p.apoio) return pega('/atendimento', '/agenda', '/chat', '/pacientes')
  if (p.adminClinica) return pega('/dashboard', '/atendimento', '/agenda', '/pacientes')
  return pega('/atendimento/consultorio', '/agenda', '/pacientes', '/nova-consulta')
}

/** Tudo o que a busca (Ctrl K) pode abrir. */
export function telasDaBusca(p: Quem): ItemMenu[] {
  const extras: ItemMenu[] = p.atendente ? [] : [
    ...(p.apoio ? [] : [
      { href: '/assistente-ia', label: 'Assistente de IA', icon: Sparkles, busca: 'perguntar' },
      { href: '/historico', label: 'Histórico de consultas', icon: Clock },
    ]),
    { href: '/atendimento/recepcao', label: 'Recepção', icon: ConciergeBell, busca: 'chegadas senhas check-in' },
    { href: '/notificacoes', label: 'Notificações', icon: Bell },
    { href: '/lgpd', label: 'Privacidade e LGPD', icon: ShieldCheck },
  ]
  return [...gruposDoMenu(p).flatMap(g => g.items), ...extras, ...itensDeConfiguracao(p)]
}

// Telas que são abas de outra contam como ativas no item do menu
const ALIAS: Record<string, string[]> = { '/pacientes': ['/historico'], '/gestao': ['/relatorios'], '/orcamentos': [] }
export function itemAtivo(href: string, pathname: string, hrefs: string[] = []) {
  const casa = (h: string) => pathname === h || pathname.startsWith(h + '/')
  if (![href, ...(ALIAS[href] || [])].some(casa)) return false
  // "Meu consultório" fica dentro de /atendimento: só o endereço mais específico acende
  return !hrefs.some(h => h !== href && h.startsWith(href + '/') && casa(h))
}

export const ICONE_CONFIG = Settings2
