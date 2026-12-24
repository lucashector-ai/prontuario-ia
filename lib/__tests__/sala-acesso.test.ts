import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const h = vi.hoisted(() => ({ banco: {} as Record<string, any[]> }))
vi.mock('@/lib/servidor', async () => ({ supabaseServidor: (await import('./bancoFalso')).criarBancoFalso(h) }))

import { assinarToken } from '../token'
import { GET, PATCH } from '@/app/api/sala/[sala_id]/route'

const MEDICO = { sub: 'm1', tipo: 'medico' as const, clinica_id: 'cA', medico_id: 'm1' }
const OUTRA = { sub: 'm3', tipo: 'medico' as const, clinica_id: 'cB', medico_id: 'm3' }
const params = { params: { sala_id: 's1' } }

async function req(quem: any, corpo?: any) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (quem) headers.authorization = 'Bearer ' + await assinarToken(quem)
  return new NextRequest('http://localhost/api/sala/s1', { method: corpo ? 'PATCH' : 'GET', headers, body: corpo ? JSON.stringify(corpo) : undefined })
}
const status = () => h.banco.teleconsultas[0].status

beforeAll(() => { process.env.SUPABASE_JWT_SECRET = 'segredo-de-teste-com-tamanho-suficiente-123456' })
beforeEach(() => {
  h.banco = {
    medicos: [{ id: 'm1', nome: 'Dra. Ana', clinica_id: 'cA' }, { id: 'm3', nome: 'Dr. Rui', clinica_id: 'cB' }],
    pacientes: [{ id: 'p1', nome: 'Paulo' }],
    agendamentos: [{ id: 'ag1', data_hora: '2027-01-10T12:00:00Z' }],
    teleconsultas: [{ id: 't1', sala_id: 's1', medico_id: 'm1', paciente_id: 'p1', agendamento_id: 'ag1', status: 'aguardando' }],
  }
})

describe('sala de vídeo', () => {
  it('o paciente entra sem login e vê com quem e a que horas', async () => {
    const r = await GET(await req(null), params)
    expect(r.status).toBe(200)
    expect(await r.json()).toMatchObject({ medico: { nome: 'Dra. Ana' }, horario: '2027-01-10T12:00:00Z' })
  })

  it('sala encerrada só reabre para a clínica dela', async () => {
    h.banco.teleconsultas[0].status = 'encerrada'
    for (const quem of [null, OUTRA]) expect((await GET(await req(quem), params)).status).toBe(410)
    expect(status()).toBe('encerrada')
    expect((await GET(await req(MEDICO), params)).status).toBe(200)
    expect(status()).toBe('aguardando')
  })

  it('sem login dá para começar, mas não para encerrar nem ressuscitar a sala', async () => {
    expect((await PATCH(await req(null, { status: 'em_andamento' }), params)).status).toBe(200)
    expect((await PATCH(await req(null, { status: 'encerrada' }), params)).status).toBe(403)
    expect((await PATCH(await req(MEDICO, { status: 'encerrada' }), params)).status).toBe(200)
    expect((await PATCH(await req(null, { status: 'em_andamento' }), params)).status).toBe(403)
    expect(status()).toBe('encerrada')
  })
})
