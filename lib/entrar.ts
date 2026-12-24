/** Entrar com e-mail e senha: guarda a sessão no navegador e diz para onde ir. Usado no login e na tela bloqueada. */
import { guardarToken } from '@/lib/sessao'
import { destinoInicial } from '@/lib/destino'
import { listarUnidades } from '@/lib/unidades-cliente'

export type ResultadoLogin = { destino: string; erro?: undefined } | { erro: string; destino?: undefined }

export async function entrarComSenha(form: { email: string; senha: string }): Promise<ResultadoLogin> {
  const generico = 'Não foi possível entrar. Tente de novo.'
  try {
    const res = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
    const data = await res.json().catch(() => null)
    if (!data) return { erro: generico }
    if (!res.ok) return { erro: data.error || generico }
    const clinica = data.tipo === 'clinica'
    const pessoa = clinica ? data.admin : data.tipo === 'medico' ? data.medico : null
    if (!pessoa) return { erro: generico }

    guardarToken(data.token)
    localStorage.setItem(clinica ? 'clinica_admin' : 'medico', JSON.stringify(pessoa))
    localStorage.removeItem(clinica ? 'medico' : 'clinica_admin')
    if (data.clinica) {
      localStorage.setItem('clinica', JSON.stringify(data.clinica))
      if (data.clinica.nome) localStorage.setItem('c360-ultima-clinica', data.clinica.nome)
    }
    if (!clinica && data.precisa_trocar_senha) return { destino: '/trocar-senha-obrigatoria' }

    const destino = destinoInicial(clinica ? 'clinica' : 'medico', pessoa)
    if (destino === '/onboarding') return { destino }
    // Quem atende em mais de um lugar escolhe onde vai trabalhar agora
    const { unidades } = await listarUnidades().catch(() => ({ unidades: [] }))
    return { destino: unidades.length > 1 ? '/escolher-clinica' : destino }
  } catch {
    return { erro: 'Sem conexão com a internet. Confira e tente de novo.' }
  }
}
