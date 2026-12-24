import { supabaseServidor as db } from '@/lib/servidor'
import { emailExato } from '@/lib/email-busca'
import { marcaDaSenha } from '@/lib/token'

/**
 * Contas de um e-mail, na mesma ordem de prioridade do login: administrador da clínica primeiro;
 * senão, os cadastros em medicos (a mesma pessoa pode ter um por unidade).
 */
export async function contasDoEmail(email: string) {
  const { data: admins } = await db.from('clinica_admins').select('id, email, senha_hash, ativo').ilike('email', emailExato(email)).limit(1)
  const daClinica = (admins || []).filter((a: any) => a.ativo)
  if (admins?.length) return { tabela: 'clinica_admins' as const, contas: daClinica as any[] }
  const { data: medicos } = await db.from('medicos').select('id, email, senha_hash, ativo').ilike('email', emailExato(email)).order('id')
  return { tabela: 'medicos' as const, contas: (medicos || []).filter((m: any) => m.ativo) as any[] }
}

export const marcaDasContas = (contas: { senha_hash: string | null }[]) => marcaDaSenha(contas.map(c => c.senha_hash || ''))
