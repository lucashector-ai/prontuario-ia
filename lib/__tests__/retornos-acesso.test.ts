import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

/** Banco de mentira: filtra de verdade por eq/in, para provar que nada de outra clínica passa. */
const h = vi.hoisted(() => ({ banco: {} as Record<string, any[]>, lembrados: [] as string[] }))
vi.mock('@/lib/servidor', () => {
  const tabela = (nome: string) => {
    let op = 'select', dados: any = null
    const filtros: ((l: any) => boolean)[] = []
    const rodar = () => {
      const linhas = (h.banco[nome] ||= [])
      if (op === 'insert') { const n = { id: 'novo', ...dados }; linhas.push(n); return [n] }
      const achadas = linhas.filter(l => filtros.every(f => f(l)))
      if (op === 'update') achadas.forEach(l => Object.assign(l, dados))
      if (op === 'delete') h.banco[nome] = linhas.filter(l => !achadas.includes(l))
      return achadas
    }
    const q: any = {
      select: () => q, order: () => q, limit: () => q,
      insert: (d: any) => { op = 'insert'; dados = d; return q },
      update: (d: any) => { op = 'update'; dados = d; return q },
      delete: () => { op = 'delete'; return q },
      eq: (c: string, v: any) => { filtros.push(l => l[c] === v); return q },
      in: (c: string, v: any[]) => { filtros.push(l => v.includes(l[c])); return q },
      gte: () => q, lte: () => q,
      maybeSingle: async () => ({ data: rodar()[0] || null, error: null }),
      single: async () => ({ data: rodar()[0] || null, error: null }),
      then: (ok: any, falha: any) => Promise.resolve({ data: rodar(), error: null }).then(ok, falha),
    }
    return q
  }
  return { supabaseServidor: { from: tabela } }
})
vi.mock('@/app/api/retornos/comum', () => ({
  conciliarRetornos: async () => 0, faltaMigration: () => false,
  lembrarRetorno: async (r: any) => { h.lembrados.push(r.id); return { ok: true } },
}))

import { assinarToken } from '../token'
import { DELETE, GET, PATCH, POST } from '@/app/api/retornos/route'

const A = { sub: 'm1', tipo: 'medico' as const, clinica_id: 'cA', medico_id: 'm1' }
const RECEPCAO = { sub: 'm2', tipo: 'medico' as const, clinica_id: 'cA', medico_id: 'm2' }
const GESTOR = { sub: 'adm', tipo: 'clinica' as const, clinica_id: 'cA', medico_id: null }
const AUTONOMO = { sub: 'm4', tipo: 'medico' as const, clinica_id: null, medico_id: 'm4' }

async function req(quem: any, metodo: string, busca = '', corpo?: any) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (quem) headers.authorization = 'Bearer ' + await assinarToken(quem)
  return new NextRequest('http://localhost/api/retornos' + busca, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined })
}

beforeAll(() => { process.env.SUPABASE_JWT_SECRET = 'segredo-de-teste-com-tamanho-suficiente-123456' })
beforeEach(() => {
  h.lembrados = []
  h.banco = {
    medicos: [{ id: 'm1', clinica_id: 'cA', cargo: 'medico' }, { id: 'm2', clinica_id: 'cA', cargo: 'recepcionista' }, { id: 'm3', clinica_id: 'cB', cargo: 'medico' }, { id: 'm4', clinica_id: null, cargo: 'medico' }],
    pacientes: [{ id: 'pA', nome: 'Ana', clinica_id: 'cA', medico_id: 'm1' }, { id: 'pB', nome: 'Bruno', clinica_id: 'cB', medico_id: 'm3' }, { id: 'p4', nome: 'Caio', clinica_id: null, medico_id: 'm4' }],
    retornos: [{ id: 'rA', medico_id: 'm1', paciente_id: 'pA', status: 'pendente', data_prevista: '2027-01-10' }, { id: 'rB', medico_id: 'm3', paciente_id: 'pB', status: 'pendente', data_prevista: '2027-01-11' }],
    agendamentos: [{ id: 'agA', paciente_id: 'pA' }, { id: 'agB', paciente_id: 'pB' }],
    consultas: [{ id: 'coA', paciente_id: 'pA' }, { id: 'coB', paciente_id: 'pB' }],
  }
})

describe('/api/retornos só alcança a clínica da sessão', () => {
  it('sem sessão, nada responde', async () => {
    expect((await GET(await req(null, 'GET', '?medico_id=m1'))).status).toBe(401)
    expect((await POST(await req(null, 'POST', '', {}))).status).toBe(401)
    expect((await PATCH(await req(null, 'PATCH', '', { id: 'rA' }))).status).toBe(401)
    expect((await DELETE(await req(null, 'DELETE', '?id=rA'))).status).toBe(401)
  })

  it('médico, recepção e gestor veem os retornos da própria clínica', async () => {
    for (const quem of [A, RECEPCAO, GESTOR]) {
      const r = await GET(await req(quem, 'GET', '?medico_id=m1'))
      expect(r.status).toBe(200)
      expect((await r.json()).retornos.map((x: any) => x.paciente.nome)).toEqual(['Ana'])
    }
  })

  it('não lista retornos de médico de outra clínica', async () => {
    for (const quem of [A, RECEPCAO, GESTOR, AUTONOMO]) expect((await GET(await req(quem, 'GET', '?medico_id=m3'))).status).toBe(403)
  })

  it('não altera, não lembra e não apaga retorno de outra clínica', async () => {
    expect((await PATCH(await req(A, 'PATCH', '', { id: 'rB', status: 'concluido' }))).status).toBe(404)
    expect((await PATCH(await req(A, 'PATCH', '', { id: 'rB', acao: 'lembrar' }))).status).toBe(404)
    expect((await DELETE(await req(A, 'DELETE', '?id=rB'))).status).toBe(404)
    expect(h.lembrados).toEqual([])
    expect(h.banco.retornos.find(r => r.id === 'rB').status).toBe('pendente')
  })

  it('não cria retorno para médico, paciente ou consulta de fora', async () => {
    const base = { medico_id: 'm1', paciente_id: 'pA', data_prevista: '2027-02-01' }
    for (const troca of [{ medico_id: 'm3' }, { paciente_id: 'pB' }, { consulta_id: 'coB' }, { medico_id: { id: 'm1' } }])
      expect((await POST(await req(A, 'POST', '', { ...base, ...troca }))).status).toBe(403)
    expect(h.banco.retornos).toHaveLength(2)
  })

  it('não liga o retorno a um agendamento de outro paciente', async () => {
    expect((await PATCH(await req(A, 'PATCH', '', { id: 'rA', agendamento_id: 'agB' }))).status).toBe(403)
    expect((await PATCH(await req(A, 'PATCH', '', { id: 'rA', agendamento_id: 'agA' }))).status).toBe(200)
  })

  it('o uso normal continua: criar, lembrar, concluir e apagar', async () => {
    expect((await POST(await req(RECEPCAO, 'POST', '', { medico_id: 'm1', paciente_id: 'pA', data_prevista: '2027-02-01', consulta_id: 'coA' }))).status).toBe(200)
    expect((await PATCH(await req(A, 'PATCH', '', { id: 'rA', acao: 'lembrar' }))).status).toBe(200)
    expect((await PATCH(await req(GESTOR, 'PATCH', '', { id: 'rA', status: 'concluido' }))).status).toBe(200)
    expect((await DELETE(await req(A, 'DELETE', '?id=rA'))).status).toBe(200)
  })

  it('médico sem clínica cuida só dos próprios', async () => {
    expect((await POST(await req(AUTONOMO, 'POST', '', { medico_id: 'm4', paciente_id: 'p4', data_prevista: '2027-02-01' }))).status).toBe(200)
    expect((await POST(await req(AUTONOMO, 'POST', '', { medico_id: 'm4', paciente_id: 'pA', data_prevista: '2027-02-01' }))).status).toBe(403)
  })
})
