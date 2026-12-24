import { beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const h = vi.hoisted(() => ({ banco: {} as Record<string, any[]> }))
vi.mock('@/lib/servidor', async () => ({ supabaseServidor: (await import('./bancoFalso')).criarBancoFalso(h) }))
vi.mock('@supabase/supabase-js', async () => ({ createClient: () => ({ from: (t: string) => falso().from(t) }) }))
import { criarBancoFalso } from './bancoFalso'
const falso = () => criarBancoFalso(h) as any

import { assinarToken } from '../token'
import { POST } from '@/app/api/public/route'

async function gerar(quem: any, medico_id: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (quem) headers.authorization = 'Bearer ' + await assinarToken(quem)
  return (await POST(new NextRequest('http://localhost/api/public', { method: 'POST', headers, body: JSON.stringify({ medico_id }) }))).status
}

beforeAll(() => { process.env.SUPABASE_JWT_SECRET = 'segredo-de-teste-com-tamanho-suficiente-123456' })
beforeEach(() => { h.banco = { medicos: [{ id: 'm1', clinica_id: 'cA' }, { id: 'm2', clinica_id: 'cA' }, { id: 'm3', clinica_id: 'cB' }] } })

it('chave de integração só sai para o próprio médico ou a clínica dele', async () => {
  const medico = { sub: 'm1', tipo: 'medico', clinica_id: 'cA', medico_id: 'm1' }
  expect(await gerar(null, 'm1')).toBe(401)
  expect(await gerar(medico, 'm2')).toBe(403)
  expect(await gerar(medico, 'm3')).toBe(403)
  expect(await gerar({ sub: 'cA', tipo: 'clinica', clinica_id: 'cA' }, 'm3')).toBe(403)
  expect(h.banco.medicos.some(m => m.api_key)).toBe(false)
  expect(await gerar(medico, 'm1')).toBe(200)
  expect(h.banco.medicos[0].api_key).toMatch(/^mk_/)
})
