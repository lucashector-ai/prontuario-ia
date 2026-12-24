/** Formatos de cadastro usados na lista e na ficha do paciente. */
export function formatarTelefone(v: string) {
  const n = v.replace(/\D/g, '').slice(0, 11)
  if (n.length <= 2) return n
  if (n.length <= 6) return `(${n.slice(0, 2)}) ${n.slice(2)}`
  if (n.length <= 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`
  return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`
}

export function formatarCPF(v: string) {
  const n = v.replace(/\D/g, '').slice(0, 11)
  if (n.length <= 3) return n
  if (n.length <= 6) return `${n.slice(0, 3)}.${n.slice(3)}`
  if (n.length <= 9) return `${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6)}`
  return `${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6, 9)}-${n.slice(9)}`
}

/** Nascimento vem como AAAA-MM-DD: lido por partes, sem mudar de dia por causa do fuso. */
export function calcularIdade(nasc?: string | null): number | null {
  const [a, m, d] = String(nasc || '').slice(0, 10).split('-').map(Number)
  if (!a || !m || !d) return null
  const h = new Date()
  return h.getFullYear() - a - (h.getMonth() + 1 < m || (h.getMonth() + 1 === m && h.getDate() < d) ? 1 : 0)
}

export const nascimentoBR = (s?: string | null) => { const [a, m, d] = String(s || '').slice(0, 10).split('-'); return a && m && d ? `${d}/${m}/${a}` : null }

/** "12 mar 2026" */
export const dataCurta = (s?: string | null) => {
  if (!s) return ''
  const d = new Date(s.length === 10 ? s + 'T12:00:00' : s)
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '').replace(/ de /g, ' ')
}
export const horaMin = (s: string) => new Date(s).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** O nome pode vir com ou sem o tratamento; nunca adivinha o gênero. */
export const comTratamento = (nome?: string | null) => !nome ? '' : /^dra?\.?\s/i.test(nome) ? nome : `Dr(a). ${nome}`

export const urlNovaConsulta = (p: { id: string; nome?: string | null; telefone?: string | null }) => {
  const q = new URLSearchParams({ paciente_id: p.id })
  if (p.nome) q.set('paciente_nome', p.nome)
  if (p.telefone) q.set('paciente_tel', p.telefone)
  return '/nova-consulta?' + q
}
