import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const h = vi.hoisted(() => ({ banco: {} as Record<string, any[]> }))
vi.mock('@/lib/servidor', async () => ({ supabaseServidor: (await import('./bancoFalso')).criarBancoFalso(h) }))
vi.mock('@/lib/supabase', async () => ({ supabase: (await import('./bancoFalso')).criarBancoFalso(h) }))

import { assinarToken } from '../token'
import { foraDoEscopo } from '../escopo'
import * as agendamentos from '@/app/api/agendamentos/route'
import * as paciente from '@/app/api/pacientes/[id]/route'

const MEDICO = { sub: 'm1', tipo: 'medico' as const, clinica_id: 'cA', medico_id: 'm1' }
const DONO = { sub: 'adm', tipo: 'clinica' as const, clinica_id: 'cA', medico_id: null }

async function req(quem: any, metodo: string, busca = '', corpo?: any) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (quem) headers.authorization = 'Bearer ' + (typeof quem === 'string' ? quem : await assinarToken(quem))
  return new NextRequest('http://localhost/api/x' + busca, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined })
}
const situacao = async (r: Promise<any>) => (await r)?.status ?? 'segue'

beforeAll(() => { process.env.SUPABASE_JWT_SECRET = 'segredo-de-teste-com-tamanho-suficiente-123456'; process.env.CRON_SECRET = 'cron-de-teste' })
beforeEach(() => {
  h.banco = {
    medicos: [{ id: 'm1', clinica_id: 'cA', cargo: 'medico' }, { id: 'm2', clinica_id: 'cA', cargo: 'medico' }, { id: 'm3', clinica_id: 'cB', cargo: 'medico' }],
    pacientes: [{ id: 'pA', nome: 'Ana', clinica_id: 'cA', medico_id: 'm1' }, { id: 'pB', nome: 'Bruno', clinica_id: 'cB', medico_id: 'm3' }],
    agendamentos: [{ id: 'agA', medico_id: 'm1', paciente_id: 'pA', status: 'agendado' }, { id: 'agB', medico_id: 'm3', paciente_id: 'pB', status: 'agendado' }],
    whatsapp_conversas: [{ id: 'cvA', medico_id: 'm2' }, { id: 'cvB', medico_id: 'm3' }],
    teleconsultas: [{ id: 't1', sala_id: 'sala-b', medico_id: 'm3' }],
  }
})

describe('foraDoEscopo', () => {
  it('sem sessão responde 401', async () => expect(await situacao(foraDoEscopo(await req(null, 'GET', '?medico_id=m1')))).toBe(401))

  it('deixa passar o que é da clínica', async () => {
    for (const busca of ['?medico_id=m1', '?medico_id=m2', '?medico_ids=m1,m2', '?clinica_id=cA', '?paciente_id=pA', '?agendamento_id=agA', '?conversa_id=cvA', ''])
      expect(await situacao(foraDoEscopo(await req(MEDICO, 'GET', busca)))).toBe('segue')
    expect(await situacao(foraDoEscopo(await req(DONO, 'GET', '?medico_id=adm')))).toBe('segue')
  })

  it('barra o que é de outra clínica, na URL ou no corpo', async () => {
    const fora: Record<string, any> = { medico_id: 'm3', clinica_id: 'cB', paciente_id: 'pB', agendamento_id: 'agB', conversa_id: 'cvB', sala_id: 'sala-b', medicoId: 'm3', clinicaId: 'cB', pacienteId: 'pB' }
    for (const [campo, v] of Object.entries(fora)) {
      expect(await situacao(foraDoEscopo(await req(MEDICO, 'GET', `?${campo}=${v}`)))).toBe(403)
      expect(await situacao(foraDoEscopo(await req(MEDICO, 'POST', '', { [campo]: v })))).toBe(403)
    }
    expect(await situacao(foraDoEscopo(await req(MEDICO, 'GET', '?medico_ids=m1,m3')))).toBe(403)
  })

  it('id certo na URL não esconde id errado no corpo, nem valor de outro tipo', async () => {
    expect(await situacao(foraDoEscopo(await req(MEDICO, 'POST', '?medico_id=m1', { medico_id: 'm3' })))).toBe(403)
    expect(await situacao(foraDoEscopo(await req(MEDICO, 'POST', '', { medico_id: { neq: 'x' } })))).toBe(403)
    expect(await situacao(foraDoEscopo(await req(MEDICO, 'POST', '', [{ medico_id: 'm3' }])))).toBe(403)
  })

  it('exige, gestor e cron', async () => {
    expect(await situacao(foraDoEscopo(await req(MEDICO, 'GET'), { exige: true }))).toBe(400)
    expect(await situacao(foraDoEscopo(await req(MEDICO, 'GET'), { gestor: true }))).toBe(403)
    expect(await situacao(foraDoEscopo(await req('cron-de-teste', 'POST', '', { medico_id: 'm3' }), { cron: true }))).toBe('segue')
    expect(await situacao(foraDoEscopo(await req('cron-de-teste', 'POST', '', { medico_id: 'm3' })))).toBe(401)
  })
})

describe('rotas de verdade', () => {
  it('/api/agendamentos não lista, altera nem apaga fora da clínica', async () => {
    expect((await agendamentos.GET(await req(MEDICO, 'GET'))).status).toBe(400)
    expect((await agendamentos.GET(await req(MEDICO, 'GET', '?paciente_id=pB'))).status).toBe(403)
    expect((await agendamentos.PATCH(await req(MEDICO, 'PATCH', '', { id: 'agB', status: 'cancelado' }))).status).toBe(403)
    expect((await agendamentos.PATCH(await req(MEDICO, 'PATCH', '', { id: 'agA', medico_id: 'm3' }))).status).toBe(403)
    expect((await agendamentos.DELETE(await req(MEDICO, 'DELETE', '?id=agB'))).status).toBe(403)
    expect(h.banco.agendamentos).toHaveLength(2)
    expect((await agendamentos.PATCH(await req(MEDICO, 'PATCH', '', { id: 'agA', status: 'confirmado' }))).status).toBe(200)
    expect((await (await agendamentos.GET(await req(MEDICO, 'GET', '?paciente_id=pA'))).json()).agendamentos).toHaveLength(1)
  })

  it('/api/pacientes/[id] só abre paciente da clínica', async () => {
    expect((await paciente.GET(await req(MEDICO, 'GET'), { params: { id: 'pB' } })).status).toBe(403)
    expect((await paciente.DELETE(await req(MEDICO, 'DELETE'), { params: { id: 'pB' } })).status).toBe(403)
    expect((await paciente.PATCH(await req(MEDICO, 'PATCH', '', { nome: 'Ana Paula', id: 'pB' }), { params: { id: 'pA' } })).status).toBe(200)
    expect(h.banco.pacientes.map(p => p.id)).toEqual(['pA', 'pB'])
  })
})

/** Rota nova com a chave de servidor precisa conferir a sessão ou entrar nesta lista, com motivo. */
const PUBLICAS = [
  'automacoes/tick',   // exige sessão no middleware, não recebe ids e não devolve dados
  'agenda-publica/', 'atendentes/login', 'cadastro-', 'canais/instagram/', 'convite', 'login', 'public', 'reset-password', 'forgot-password',
  'superadmin', 'verificar-email', 'whatsapp', 'instagram', 'messenger', 'cron/', 'sala/', 'painel/', 'totem/', 'portal/', 'formularios/buscar', 'formularios/responder',
]
it('toda rota que usa a chave de servidor confere a sessão', () => {
  const raiz = join(process.cwd(), 'app/api')
  const rotas = (readdirSync(raiz, { recursive: true }) as string[]).filter(f => f.endsWith('route.ts'))
  const abertas = rotas.filter(f => {
    const rota = f.replace(/\/?route\.ts$/, ''), s = readFileSync(join(raiz, f), 'utf8')
    if (!/supabaseServidor|SERVICE_ROLE|lib\/supabase['"]|tiss\/servidor|sofia\/config/.test(s)) return false
    if (PUBLICAS.some(p => (p.endsWith('/') || p.endsWith('-') ? rota.startsWith(p) : rota === p))) return false
    return !/foraDoEscopo|contextoDaRequisicao|sessaoDaRequisicao|escopoCanais|contextoAtendimento/.test(s)
  })
  expect(abertas).toEqual([])
})
