import { tokenSessao } from '@/lib/supabase'

/** Salva o cadastro da clínica pelo servidor, que confere quem administra. Devolve o recado do erro, ou null se salvou. */
export async function salvarClinica(campos: Record<string, any>): Promise<string | null> {
  const t = tokenSessao()
  const r = await fetch('/api/minha-clinica', { method: 'PATCH', headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) }, body: JSON.stringify(campos) }).catch(() => null)
  if (r?.ok) return null
  return (await r?.json().catch(() => null))?.error || 'Não foi possível salvar. Confira a conexão e tente de novo.'
}
