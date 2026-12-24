import { ehDemo } from '@/lib/demo'

/** "Meu posto" na Central de atendimento: onde cada pessoa trabalha e qual aba abre primeiro. */
export type Posto = 'agora' | 'recepcao' | 'triagem' | 'consultorio' | 'saidas' | 'telas'
export type Perfil = 'gestor' | 'recepcao' | 'enfermagem' | 'medico'
export const CHAVE_POSTO = 'c360-meu-posto'

/** Que abas cada perfil vê. Um posto fixado neste computador por outra pessoa só vale se for deste perfil. */
export const PERFIS_DO_POSTO: Record<Posto, Perfil[]> = {
  agora: ['gestor', 'recepcao', 'enfermagem', 'medico'],
  recepcao: ['gestor', 'recepcao'],
  triagem: ['gestor', 'recepcao', 'enfermagem', 'medico'],
  consultorio: ['gestor', 'medico'],
  saidas: ['gestor', 'recepcao', 'medico'],
  telas: ['gestor', 'recepcao'],
}

export function perfilAtual(): Perfil {
  if (ehDemo()) return 'gestor' // demonstração: vê todas as abas (Recepção, TV e totem…)
  try {
    if (localStorage.getItem('clinica_admin')) return 'gestor'
    const m = JSON.parse(localStorage.getItem('medico') || 'null')
    if (m?.cargo === 'recepcionista') return 'recepcao'
    if (m?.cargo === 'enfermagem') return 'enfermagem'
    if (m?.cargo === 'admin') return 'gestor'
  } catch {}
  return 'medico'
}

/** Posto padrão de cada perfil (quando a pessoa ainda não fixou o dela). */
export function postoPadrao(p: Perfil): Posto {
  return p === 'recepcao' ? 'recepcao' : p === 'enfermagem' ? 'triagem' : p === 'medico' ? 'consultorio' : 'agora'
}

/** Aba em que a Central abre para esta pessoa. */
export function postoInicial(): Posto {
  if (ehDemo()) return 'agora' // demonstração: começa pela visão geral
  const perfil = perfilAtual()
  try { const v = localStorage.getItem(CHAVE_POSTO) as Posto | null; if (v && PERFIS_DO_POSTO[v]?.includes(perfil)) return v } catch {}
  return postoPadrao(perfil)
}
