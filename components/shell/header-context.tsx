'use client'

/**
 * Título/subtítulo da página exibidos no cabeçalho do app, com as ações da página à direita.
 *
 * Cada rota tem um título padrão (TITULOS_ROTA). Páginas que precisam de título
 * dinâmico usam <PageHeader titulo descricao /> ou usePageHeader(), que sobrescrevem
 * o padrão enquanto estão montadas.
 */
import { createContext, useContext, useEffect, useState } from 'react'

export type HeaderInfo = { titulo: string; descricao?: string }

const Ctx = createContext<{ header: HeaderInfo | null; setHeader: (h: HeaderInfo | null) => void; acoes: HTMLElement | null; setAcoes: (el: HTMLElement | null) => void }>({
  header: null,
  setHeader: () => {},
  acoes: null,
  setAcoes: () => {},
})

export function HeaderProvider({ children }: { children: React.ReactNode }) {
  const [header, setHeader] = useState<HeaderInfo | null>(null)
  const [acoes, setAcoes] = useState<HTMLElement | null>(null)
  return <Ctx.Provider value={{ header, setHeader, acoes, setAcoes }}>{children}</Ctx.Provider>
}

export function useHeaderInfo() {
  return useContext(Ctx).header
}

/** Lugar do cabeçalho onde a página põe os próprios botões (ver PageHeader em components/ui). */
export function useAcoesDoCabecalho() { return useContext(Ctx).acoes }
export function useRegistrarAcoes() { return useContext(Ctx).setAcoes }

/** Define o título do cabeçalho enquanto o componente estiver montado. */
export function usePageHeader(titulo: string, descricao?: string) {
  const { setHeader } = useContext(Ctx)
  useEffect(() => {
    setHeader({ titulo, descricao })
  }, [titulo, descricao, setHeader])
  useEffect(() => () => setHeader(null), [setHeader])
}

// Títulos padrão por rota (prefixo mais longo vence)
const TITULOS_ROTA: Array<[string, HeaderInfo]> = [
  ['/dashboard', { titulo: 'Início', descricao: 'Visão geral dos atendimentos da sua clínica' }],
  ['/agenda', { titulo: 'Agenda', descricao: 'Consultas e horários da equipe' }],
  ['/pacientes', { titulo: 'Pacientes', descricao: 'Cadastro e acompanhamento dos seus pacientes' }],
  ['/historico', { titulo: 'Pacientes', descricao: 'Consultas e prontuários já feitos' }],
  ['/nova-consulta', { titulo: 'Nova consulta', descricao: 'Grave a consulta e gere o prontuário automaticamente' }],
  ['/teleconsulta', { titulo: 'Teleconsulta', descricao: 'Atenda seus pacientes por vídeo' }],
  ['/exames', { titulo: 'Exames', descricao: 'Envie exames e receba uma leitura organizada' }],
  ['/assistente-ia', { titulo: 'Assistente de IA', descricao: 'Pergunte sobre condutas, doses e diagnósticos' }],
  ['/chat', { titulo: 'Mensagens', descricao: 'WhatsApp, Instagram e Messenger' }],
  ['/minha-clinica', { titulo: 'Minha clínica', descricao: 'Dados, recepção e TV, canais, Sofia e automações' }],
  ['/admin', { titulo: 'Equipe', descricao: 'Quem trabalha na clínica, acessos e desempenho' }],
  ['/formularios', { titulo: 'Formulários', descricao: 'Anamnese, consentimentos e pré-consulta' }],
  ['/configuracoes/agenda-publica', { titulo: 'Agenda online', descricao: 'Página para o paciente marcar consulta sozinho' }],
  ['/configuracoes', { titulo: 'Configurações', descricao: 'Preferências da clínica' }],
  ['/perfil', { titulo: 'Meu perfil', descricao: 'Seus dados e preferências' }],
  ['/retornos', { titulo: 'Retornos', descricao: 'Retornos previstos e pacientes para trazer de volta' }],
  ['/atendimento/recepcao', { titulo: 'Recepção', descricao: 'Chegadas, senhas e fila de hoje' }],
  ['/gestao', { titulo: 'Relatórios', descricao: 'Atendimento do dia: espera, faltas, picos e desempenho por médico' }],
  ['/atendimento/triagem', { titulo: 'Triagem', descricao: 'Sinais vitais e classificação de risco antes do médico' }],
  ['/atendimento/consultorio', { titulo: 'Consultório', descricao: 'Sua fila de hoje: chame, atenda e registre' }],
  ['/notificacoes', { titulo: 'Notificações', descricao: 'Tudo o que aconteceu na clínica, em um só lugar' }],
  ['/relatorios', { titulo: 'Relatórios', descricao: 'Produtividade, faltas e ocupação da agenda' }],
  ['/faturamento', { titulo: 'Convênios', descricao: 'Guias TISS, lotes e recebimentos' }],
  ['/modelos-prontuario', { titulo: 'Modelos de prontuário', descricao: 'Estruturas por especialidade para a IA preencher' }],
  ['/ditado', { titulo: 'Ditado', descricao: 'Digite ou dite o relato e gere o prontuário' }],
  ['/dicionario', { titulo: 'Dicionário clínico', descricao: 'Termos e abreviações da sua prática' }],
  ['/procedimentos', { titulo: 'Procedimentos', descricao: 'Serviços oferecidos pela clínica' }],
  ['/automacoes', { titulo: 'Automações', descricao: 'Mensagens e relatórios automáticos' }],
  ['/insights', { titulo: 'Indicadores da prática', descricao: 'Indicadores da sua prática' }],
  ['/lgpd', { titulo: 'Privacidade e LGPD', descricao: 'Seus dados e consentimentos' }],
]

export function tituloDaRota(pathname: string): HeaderInfo {
  let melhor: HeaderInfo | null = null
  let tam = 0
  for (const [prefixo, info] of TITULOS_ROTA) {
    if ((pathname === prefixo || pathname.startsWith(prefixo + '/')) && prefixo.length > tam) {
      melhor = info
      tam = prefixo.length
    }
  }
  return melhor || { titulo: 'Clinical 360' }
}
