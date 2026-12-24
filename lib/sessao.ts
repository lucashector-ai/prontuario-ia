/**
 * Sessão no navegador (localStorage + cookies do middleware).
 * Use `sairDaConta()` em todo botão "Sair" — limpa médico, admin, clínica e atendente.
 */

import { sairDoDemo } from '@/lib/demo'
import { sairDaMemed } from '@/lib/memed/modulo'

/** Atendente da equipe de chat (login em /login-atendente): só tem acesso ao Chat. */
export function ehAtendente(): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (localStorage.getItem('atendente')) return true
    const m = localStorage.getItem('medico')
    return !!(m && JSON.parse(m).is_atendente)
  } catch { return false }
}

/** Guarda o token emitido pelo login (o cookie httpOnly vem junto na resposta). */
export function guardarToken(token?: string | null) {
  try {
    if (token) localStorage.setItem('c360_token', token)
    localStorage.removeItem('c360_dev')
  } catch {}
  sairDoDemo() // login de verdade encerra o modo demonstração desta aba
}

/** Limpa a sessão e devolve a rota de login adequada. */
export function sairDaConta(): string {
  const atendente = ehAtendente()
  sairDoDemo()
  sairDaMemed()
  fetch('/api/logout', { method: 'POST', keepalive: true }).catch(() => {})
  for (const k of ['medico', 'clinica_admin', 'clinica', 'atendente', 'c360_token', 'c360_dev']) {
    try { localStorage.removeItem(k) } catch {}
  }
  document.cookie = 'is_atendente=; path=/; max-age=0'
  document.cookie = 'medico_id=; path=/; max-age=0'
  return atendente ? '/login-atendente' : '/login'
}

export type Bloqueio = { nome: string; email: string; clinica?: string; volta: string }
const CHAVE_BLOQUEIO = 'c360-bloqueio'

/**
 * Bloqueia o computador: encerra a sessão de verdade (o token sai do navegador) e guarda só
 * quem estava e em que tela, para a pessoa voltar digitando apenas a senha.
 */
export function bloquearTela(pessoa: { nome: string; email: string; clinica?: string }): string {
  const volta = window.location.pathname + window.location.search
  sairDaConta()
  try { localStorage.setItem(CHAVE_BLOQUEIO, JSON.stringify({ ...pessoa, volta } satisfies Bloqueio)) } catch {}
  return '/bloqueada'
}

export function lerBloqueio(): Bloqueio | null {
  try {
    const b = JSON.parse(localStorage.getItem(CHAVE_BLOQUEIO) || 'null')
    if (!b?.email) return null
    // Só volta para uma tela do próprio sistema
    return { ...b, volta: /^\/(?![\/\\])/.test(b.volta || '') ? b.volta : '/dashboard' }
  } catch { return null }
}

export function limparBloqueio() { try { localStorage.removeItem(CHAVE_BLOQUEIO) } catch {} }
