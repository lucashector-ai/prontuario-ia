export type Orcamento = {
  id: string; numero: number; status: string; validade: string; total: number; desconto: number; condicoes: string[]; condicao_escolhida: string | null
  observacoes: string | null; respondido_em: string | null; aceito_por: string | null; itens: { descricao: string; quantidade: number; valor_unitario: number }[]
}

export type Portal = {
  clinica: { nome: string; logo_url: string | null; telefone: string | null; endereco: string | null }
  paciente: { primeiro_nome: string }
  proxima: null | {
    id: string; data_hora: string; duracao: number; tipo: string | null; confirmada: boolean; remarcar_pedido: boolean
    medico: string | null; especialidade: string | null; teleconsulta: string | null; pode_checkin: boolean; checkin: { senha: string } | null
  }
  formularios: { nome: string; url: string }[]
  retorno: { data_prevista: string; motivo: string | null } | null
  documentos: { id: string; tipo: string; titulo: string; criado_em: string }[]
  anexos: { id: string; nome_arquivo: string; criado_em: string }[]
  orcamentos: Orcamento[]
}

export const TZ = 'America/Sao_Paulo'
