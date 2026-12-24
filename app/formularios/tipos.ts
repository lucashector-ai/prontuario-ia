import type { Template } from '@/lib/formularios/types'

/**
 * Tipo do formulário (Anamnese, Consentimento…). O banco não guarda esse
 * campo, então é inferido do nome/especialidade só para agrupar a lista.
 */
export type TipoFormulario = 'Anamnese' | 'Consentimento' | 'Pré-consulta' | 'Pesquisa' | 'Outros'

export const TIPOS_FORMULARIO: TipoFormulario[] = ['Anamnese', 'Consentimento', 'Pré-consulta', 'Pesquisa', 'Outros']

const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

export function tipoDoTemplate(t: Pick<Template, 'nome' | 'especialidade' | 'descricao'>): TipoFormulario {
  const s = norm([t.nome, t.especialidade, t.descricao].filter(Boolean).join(' '))
  if (/consentimento|termo|autoriza/.test(s)) return 'Consentimento'
  if (/satisfacao|pesquisa|avaliacao do atendimento|nps|feedback/.test(s)) return 'Pesquisa'
  if (/pre-consulta|pre consulta|preconsulta|triagem|retorno|check-?in/.test(s)) return 'Pré-consulta'
  if (/anamnese|historico|ficha/.test(s)) return 'Anamnese'
  return 'Outros'
}

export function normalizarBusca(t: string) {
  return norm(t)
}
