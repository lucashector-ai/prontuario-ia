/** Partes de "Clínica" nas Configurações. O id vai no endereço: /minha-clinica?aba=salas */
export const ABAS_CLINICA = [
  { id: 'visao', label: 'Dados da clínica' },
  { id: 'unidades', label: 'Unidades' },
  { id: 'atendimento', label: 'Recepção e painel' },
  { id: 'salas', label: 'Salas e equipamentos' },
  { id: 'procedimentos', label: 'Procedimentos' },
  { id: 'canais', label: 'Canais' },
  { id: 'sofia', label: 'Sofia' },
  { id: 'automacoes', label: 'Mensagens automáticas' },
  { id: 'lgpd', label: 'Privacidade e LGPD' },
] as const

export type AbaClinica = (typeof ABAS_CLINICA)[number]['id']

/** Endereço sem aba, ou com aba desconhecida, abre os dados da clínica. */
export const abaDaClinica = (v: string | null | undefined): AbaClinica => ABAS_CLINICA.find(a => a.id === v)?.id || 'visao'
