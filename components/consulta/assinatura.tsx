'use client'
/**
 * Assinatura do prontuário no navegador. Quem decide é o servidor (PATCH /api/consultas/[id]);
 * aqui ficam a chamada, o selo e os avisos que as telas mostram.
 *   null       registro anterior à regra: finalizado, sem selo
 *   rascunho   falta o médico revisar e assinar
 *   assinado   não muda mais
 */
import { Badge } from '@/components/ui'
import { confirmar } from '@/components/ui/dialogos'
import { ehDemo } from '@/lib/demo'
import { tokenSessao } from '@/lib/supabase'
import { lerToken } from '@/lib/token'

export type Assinatura = 'rascunho' | 'assinado' | null
export type TextoProntuario = { subjetivo?: string | null; objetivo?: string | null; avaliacao?: string | null; plano?: string | null; receita?: string | null; secoes?: { titulo: string; conteudo: string }[] | null }

/** Quem está logado é o médico desta consulta? Dono, recepção e colegas não assinam. */
export function podeAssinar(medicoId?: string | null) {
  if (ehDemo()) return true
  const s = lerToken(tokenSessao())
  return !!medicoId && s?.tipo === 'medico' && s.medico_id === medicoId
}

/** Só os campos de texto: é o que a rota aceita. */
export function textoParaSalvar(p: TextoProntuario) {
  return {
    subjetivo: p.subjetivo || '', objetivo: p.objetivo || '', avaliacao: p.avaliacao || '', plano: p.plano || '',
    ...(p.receita !== undefined ? { receita: p.receita || '' } : {}),
    ...(Array.isArray(p.secoes) && p.secoes.length ? { secoes: p.secoes } : {}),
  }
}

/** Salva o texto e, com `assinar`, assina. Lança erro com a mensagem pronta para mostrar. */
export async function salvarProntuario(id: string, corpo: Record<string, unknown>): Promise<{ assinatura: Assinatura; assinado_em: string | null }> {
  if (ehDemo()) return corpo.assinar ? { assinatura: 'assinado', assinado_em: new Date().toISOString() } : { assinatura: 'rascunho', assinado_em: null }
  let r: Response
  const body = JSON.stringify(corpo)
  try {
    // keepalive: termina de salvar mesmo se a pessoa sair da tela (o navegador limita a 64 KB)
    r = await fetch('/api/consultas/' + id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body, keepalive: body.length < 30000 })
  } catch { throw new Error('Sem conexão. O texto continua nesta tela, tente salvar de novo.') }
  const d = await r.json().catch(() => null)
  if (!r.ok || !d?.consulta) throw new Error(d?.error || 'Não foi possível salvar o prontuário. Tente de novo.')
  return d.consulta
}

export function SeloAssinatura({ assinatura, curto, em }: { assinatura?: Assinatura; curto?: boolean; em?: string | null }) {
  if (assinatura === 'rascunho') return <Badge tone="warning" dot style={{ whiteSpace: curto ? 'nowrap' : 'normal' }}>{curto ? 'Falta assinar' : 'Rascunho, falta revisar e assinar'}</Badge>
  if (assinatura === 'assinado') return <Badge tone="success" dot style={{ whiteSpace: 'normal' }}>{em && !curto ? `Assinado em ${quando(em)}` : 'Assinado'}</Badge>
  return null
}

export const horaDe = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
const quando = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' às ' + horaDe(iso)

/** Antes de abrir o PDF ou mandar algo ao paciente: avisa que o texto ainda não foi assinado. */
export async function seguirComRascunho(assinatura: Assinatura | undefined, acao: string) {
  if (assinatura !== 'rascunho') return true
  return confirmar({ titulo: 'Falta assinar este prontuário', mensagem: `O texto ainda é um rascunho e pode ter erros da IA. O recomendado é revisar e assinar antes. Quer ${acao} mesmo assim?`, confirmar: 'Continuar', cancelar: 'Voltar e revisar' })
}
