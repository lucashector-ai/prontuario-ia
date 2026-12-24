/**
 * Banco de mentira para histórias inteiras: além do que o bancoFalso faz, cada linha ganha id e data próprios,
 * ordena, limita, compara datas, junta tabelas (`paciente:pacientes(...)`) e imita as funções da fila (0018/0020).
 */
type Linha = Record<string, any>
let relogio = 0
const agora = () => new Date(Date.now() + relogio++).toISOString()   // nunca duas linhas na mesma hora

const vale = (l: Linha, c: string, op: string, v: string): boolean => {
  const x = l[c] ?? null
  if (op.startsWith('not.')) return x !== null && !vale(l, c, op.slice(4), v)
  if (op === 'in') return v.replace(/[()]/g, '').split(',').includes(String(x))
  if (op === 'is') return String(x) === v
  if (op === 'eq') return x !== null && String(x) === v
  if (op === 'ilike') return new RegExp('^' + v.replace(/%/g, '.*') + '$', 'i').test(String(x ?? ''))
  throw new Error('banco de mentira: operador ' + op)
}

export function criarBancoCompleto(estado: { banco: Record<string, Linha[]> }) {
  const tabela = (n: string) => (estado.banco[n] ||= [])
  const juntar = (l: Linha, campos: string) => {
    const r = { ...l }
    for (const [, apelido, alvo] of Array.from(campos.matchAll(/(\w+):(\w+)\(/g))) {
      const porColuna = alvo.endsWith('_id')   // `medicos:medico_id(...)` ou `paciente:pacientes(...)`
      r[apelido] = tabela(porColuna ? apelido : alvo).find(x => x.id === l[porColuna ? alvo : apelido + '_id']) || null
    }
    return r
  }
  const from = (nome: string) => {
    let op = 'select', dados: any = null, campos = '', limite = Infinity, conflito = 'id'
    const filtros: ((l: Linha) => boolean)[] = [], ordens: [string, boolean][] = []
    const nova = (d: Linha) => {
      const n: Linha = { id: `${nome}-${tabela(nome).length + 1}`, [nome === 'notificacoes_medico' ? 'criada_em' : 'criado_em']: agora(), ...(nome === 'atendimentos' ? { chegada_em: agora(), chamadas: 0 } : {}), ...JSON.parse(JSON.stringify(d)) }
      tabela(nome).push(n); return n
    }
    const rodar = () => {
      const lista = Array.isArray(dados) ? dados : [dados]
      if (op === 'insert') return lista.map(nova).map(l => juntar(l, campos))
      if (op === 'upsert') return lista.map(d => { const ja = tabela(nome).find(l => l[conflito] === d[conflito]); return ja ? Object.assign(ja, d) : nova(d) })
      let achadas = tabela(nome).filter(l => filtros.every(f => f(l)))
      if (op === 'update') achadas.forEach(l => Object.assign(l, JSON.parse(JSON.stringify(dados))))
      if (op === 'delete') estado.banco[nome] = tabela(nome).filter(l => !achadas.includes(l))
      for (const [c, sobe] of [...ordens].reverse()) achadas = [...achadas].sort((a, b) => String(a[c] ?? '').localeCompare(String(b[c] ?? '')) * (sobe ? 1 : -1))
      return achadas.slice(0, limite).map(l => juntar(l, campos))
    }
    const filtro = (f: (l: Linha) => boolean) => { filtros.push(f); return q }
    const q: any = {
      select: (c = '*') => { campos = c; return q },
      insert: (d: any) => { op = 'insert'; dados = d; return q },
      update: (d: any) => { op = 'update'; dados = d; return q },
      upsert: (d: any, o?: { onConflict?: string }) => { op = 'upsert'; dados = d; conflito = o?.onConflict || 'id'; return q },
      delete: () => { op = 'delete'; return q },
      eq: (c: string, v: any) => filtro(l => l[c] === v), neq: (c: string, v: any) => filtro(l => l[c] !== v),
      in: (c: string, v: any[]) => filtro(l => v.includes(l[c])), is: (c: string, v: any) => filtro(l => (l[c] ?? null) === v),
      gte: (c: string, v: any) => filtro(l => l[c] >= v), lte: (c: string, v: any) => filtro(l => l[c] <= v),
      gt: (c: string, v: any) => filtro(l => l[c] > v), lt: (c: string, v: any) => filtro(l => l[c] < v),
      not: (c: string, o: string, v: string) => filtro(l => vale(l, c, 'not.' + o, String(v))),
      or: (s: string) => {
        const partes = s.split(/,(?![^()]*\))/).map(p => /^(\w+)\.((?:not\.)?\w+)\.(.*)$/.exec(p)!)
        return filtro(l => partes.some(([, c, o, v]) => vale(l, c, o, v)))
      },
      order: (c: string, o?: { ascending?: boolean }) => { ordens.push([c, o?.ascending !== false]); return q },
      limit: (n: number) => { limite = n; return q },
      maybeSingle: async () => ({ data: rodar()[0] || null, error: null }),
      single: async () => { const l = rodar()[0]; return { data: l || null, error: l ? null : { message: 'nenhuma linha' } } },
      then: (ok: any, falha: any) => Promise.resolve().then(rodar).then(data => ({ data, error: null, count: data.length })).then(ok, falha),
    }
    return q
  }
  const rpc = async (f: string, p: Linha) => {
    if (f === 'c360_proxima_senha') return { data: p.p_prefixo + String(tabela('atendimentos').filter(a => a.clinica_id === p.p_clinica && a.dia === p.p_dia && a.senha?.startsWith(p.p_prefixo)).length + 1).padStart(3, '0'), error: null }
    if (f === 'c360_chamar_proximo') {
      const a = tabela('atendimentos').filter(x => x.medico_id === p.p_medico && x.dia === p.p_dia && x.status === 'aguardando').sort((x, y) => (x.horario_previsto || x.chegada_em).localeCompare(y.horario_previsto || y.chegada_em))[0]
      if (a) Object.assign(a, { status: 'chamado', chamado_em: agora(), chamadas: a.chamadas + 1, consultorio_id: p.p_consultorio || a.consultorio_id })
      return { data: a ? [{ ...a }] : [], error: null }
    }
    throw new Error('banco de mentira: função ' + f)
  }
  return { from, rpc, storage: { from: () => ({ createSignedUrl: async () => ({ data: null }) }) } }
}
