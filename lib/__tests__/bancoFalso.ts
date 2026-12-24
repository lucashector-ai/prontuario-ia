/** Banco de mentira para testar rotas: filtra de verdade por eq/in/is/ilike, para provar o que passa e o que não passa. */
export function criarBancoFalso(estado: { banco: Record<string, any[]> }) {
  const from = (nome: string) => {
    let op = 'select', dados: any = null
    const filtros: ((l: any) => boolean)[] = []
    const rodar = () => {
      const linhas = (estado.banco[nome] ||= [])
      if (op === 'insert') { const n = { id: 'novo', ...(Array.isArray(dados) ? dados[0] : dados) }; linhas.push(n); return [n] }
      const achadas = linhas.filter(l => filtros.every(f => f(l)))
      if (op === 'update') achadas.forEach(l => Object.assign(l, dados))
      if (op === 'delete') estado.banco[nome] = linhas.filter(l => !achadas.includes(l))
      return achadas.map(l => ({ ...l }))   // cópia, como no banco de verdade
    }
    const q: any = {
      insert: (d: any) => { op = 'insert'; dados = d; return q },
      update: (d: any) => { op = 'update'; dados = d; return q },
      delete: () => { op = 'delete'; return q },
      eq: (c: string, v: any) => { filtros.push(l => l[c] === v); return q },
      neq: (c: string, v: any) => { filtros.push(l => l[c] !== v); return q },
      in: (c: string, v: any[]) => { filtros.push(l => v.includes(l[c])); return q },
      is: (c: string, v: any) => { filtros.push(l => (l[c] ?? null) === v); return q },
      ilike: (c: string, v: string) => {
        // Igual ao banco: "*" e "%" valem por qualquer texto, "_" por uma letra, "\\" tira o efeito (menos do "*")
        const re = v.replace(/\\[\\%_]|[.+?^${}()|[\]\\*%_]/g, x => x === '*' || x === '%' ? '.*' : x === '_' ? '.' : '\\' + x[x.length - 1])
        filtros.push(l => new RegExp('^' + re + '$', 'i').test(String(l[c] ?? ''))); return q
      },
      maybeSingle: async () => ({ data: rodar()[0] || null, error: null }),
      single: async () => ({ data: rodar()[0] || null, error: null }),
      then: (ok: any, falha: any) => Promise.resolve(rodar()).then(data => ({ data, error: null, count: data.length })).then(ok, falha),
    }
    for (const m of ['select', 'order', 'limit', 'gte', 'lte', 'gt', 'lt', 'range', 'not']) q[m] = () => q
    return q
  }
  /** Só a senha da fila: cada chamada devolve o próximo número do prefixo. */
  let senhas = 0
  const rpc = async (nome: string, a: any) => nome === 'c360_proxima_senha'
    ? { data: a.p_prefixo + String(100 + ++senhas), error: null } : { data: null, error: { message: 'rpc não simulado: ' + nome } }
  return { from, rpc }
}
