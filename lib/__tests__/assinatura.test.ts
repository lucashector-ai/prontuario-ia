import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const h = vi.hoisted(() => ({ banco: {} as Record<string, any[]> }))
vi.mock('@/lib/servidor', async () => ({ supabaseServidor: (await import('./bancoFalso')).criarBancoFalso(h) }))

import { assinarToken } from '../token'
import { POST } from '@/app/api/consultas/route'
import { PATCH } from '@/app/api/consultas/[id]/route'

const MEDICO = { sub: 'm1', tipo: 'medico' as const, clinica_id: 'cA', medico_id: 'm1' }
const COLEGA = { sub: 'm5', tipo: 'medico' as const, clinica_id: 'cA', medico_id: 'm5' }
const RECEPCAO = { sub: 'm2', tipo: 'medico' as const, clinica_id: 'cA', medico_id: 'm2' }
const DONO = { sub: 'adm', tipo: 'clinica' as const, clinica_id: 'cA', medico_id: null }
const ATENDENTE = { sub: 'at1', tipo: 'atendente' as const, clinica_id: 'cA', medico_id: null }
const DE_FORA = { sub: 'm3', tipo: 'medico' as const, clinica_id: 'cB', medico_id: 'm3' }
const AUTONOMO = { sub: 'm4', tipo: 'medico' as const, clinica_id: null, medico_id: 'm4' }

async function chamada(quem: any, metodo: string, corpo: any) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (quem) headers.authorization = 'Bearer ' + await assinarToken(quem)
  return new NextRequest('http://localhost/api/consultas', { method: metodo, headers, body: JSON.stringify(corpo) })
}
const criar = async (quem: any, corpo: any) => POST(await chamada(quem, 'POST', corpo))
const mudar = async (quem: any, id: string, corpo: any) => PATCH(await chamada(quem, 'PATCH', corpo), { params: { id } })
const linha = (id: string) => h.banco.consultas.find(c => c.id === id)

beforeAll(() => { process.env.SUPABASE_JWT_SECRET = 'segredo-de-teste-com-tamanho-suficiente-123456' })
beforeEach(() => {
  h.banco = {
    medicos: [
      { id: 'm1', clinica_id: 'cA', cargo: 'medico' }, { id: 'm5', clinica_id: 'cA', cargo: 'admin' }, { id: 'm2', clinica_id: 'cA', cargo: 'recepcionista' },
      { id: 'm3', clinica_id: 'cB', cargo: 'medico' }, { id: 'm4', clinica_id: null, cargo: 'medico' },
    ],
    pacientes: [{ id: 'pA', clinica_id: 'cA', medico_id: 'm1' }],
    consultas: [
      { id: 'rasc', medico_id: 'm1', paciente_id: 'pA', assinatura: 'rascunho', subjetivo: 'Dor', compartilhada: false },
      { id: 'feita', medico_id: 'm1', paciente_id: 'pA', assinatura: 'assinado', assinado_por: 'm1', subjetivo: 'Dor' },
      { id: 'antiga', medico_id: 'm1', paciente_id: 'pA', assinatura: null, subjetivo: 'Dor' },
      { id: 'vazia', medico_id: 'm1', paciente_id: 'pA', assinatura: 'rascunho' },
      { id: 'daRecepcao', medico_id: 'm2', paciente_id: 'pA', assinatura: 'rascunho', subjetivo: 'x' },
      { id: 'auto', medico_id: 'm4', paciente_id: null, assinatura: 'rascunho', subjetivo: 'x' },
    ],
  }
})

describe('consulta nova', () => {
  it('entra como rascunho, mesmo que o corpo diga que está assinada', async () => {
    const r = await criar(MEDICO, { medico_id: 'm1', paciente_id: 'pA', subjetivo: 'Tosse', assinatura: 'assinado', assinado_em: '2026-01-01', assinado_por: 'm1' })
    expect(r.status).toBe(200)
    const nova = linha('novo')
    expect(nova.assinatura).toBe('rascunho')
    expect(nova.assinado_em).toBeUndefined()
    expect(nova.assinado_por).toBeUndefined()
  })
})

describe('assinar', () => {
  it('o médico da consulta revisa e assina no próprio nome', async () => {
    const r = await mudar(MEDICO, 'rasc', { assinar: true, subjetivo: 'Dor há 3 dias', assinado_por: 'm5', assinado_em: '2020-01-01' })
    expect(r.status).toBe(200)
    expect(linha('rasc')).toMatchObject({ assinatura: 'assinado', assinado_por: 'm1', subjetivo: 'Dor há 3 dias' })
    expect(linha('rasc').assinado_em > '2026').toBe(true)
  })

  it('o autônomo assina a própria consulta', async () => {
    expect((await mudar(AUTONOMO, 'auto', { assinar: true })).status).toBe(200)
  })

  it('dono, colega, recepção e atendente não assinam', async () => {
    for (const quem of [DONO, COLEGA, RECEPCAO, ATENDENTE]) expect((await mudar(quem, 'rasc', { assinar: true })).status).toBe(403)
    expect((await mudar(RECEPCAO, 'daRecepcao', { assinar: true })).status).toBe(403)
    expect(linha('rasc').assinatura).toBe('rascunho')
  })

  it('sem sessão ou de outra clínica, nada acontece', async () => {
    expect((await mudar(null, 'rasc', { assinar: true })).status).toBe(401)
    expect((await mudar(DE_FORA, 'rasc', { assinar: true })).status).toBe(404)
    expect((await mudar(MEDICO, 'naoExiste', { assinar: true })).status).toBe(404)
    expect(linha('rasc').assinatura).toBe('rascunho')
  })

  it('não assina prontuário vazio', async () => {
    expect((await mudar(MEDICO, 'vazia', { assinar: true })).status).toBe(400)
    expect((await mudar(MEDICO, 'vazia', { assinar: true, secoes: [{ titulo: 'Evolução', conteudo: 'Bem.' }] })).status).toBe(200)
  })
})

describe('editar', () => {
  it('só grava o texto do prontuário', async () => {
    const r = await mudar(MEDICO, 'rasc', { plano: 'Repouso', medico_id: 'm5', paciente_id: 'pX', assinatura: 'assinado', compartilhada: true })
    expect(r.status).toBe(200)
    expect(linha('rasc')).toMatchObject({ plano: 'Repouso', medico_id: 'm1', paciente_id: 'pA', assinatura: 'rascunho', compartilhada: false })
    expect((await mudar(MEDICO, 'rasc', { compartilhada: true })).status).toBe(400)
    expect((await mudar(MEDICO, 'rasc', { plano: { a: 1 } })).status).toBe(400)
  })

  it('a conta da clínica corrige o rascunho, colega e recepção não', async () => {
    expect((await mudar(DONO, 'rasc', { plano: 'Repouso' })).status).toBe(200)
    expect((await mudar(COLEGA, 'rasc', { plano: 'x' })).status).toBe(403)
    expect((await mudar(RECEPCAO, 'rasc', { plano: 'x' })).status).toBe(403)
  })

  it('assinado não muda mais', async () => {
    for (const corpo of [{ plano: 'x' }, { assinar: true }]) {
      const r = await mudar(MEDICO, 'feita', corpo)
      expect(r.status).toBe(409)
      expect((await r.json()).error).toContain('já foi assinado')
    }
    expect(linha('feita').plano).toBeUndefined()
  })

  it('registro antigo continua editável e não vira rascunho nem assinado', async () => {
    expect((await mudar(MEDICO, 'antiga', { plano: 'Repouso' })).status).toBe(200)
    expect((await mudar(MEDICO, 'antiga', { assinar: true })).status).toBe(409)
    expect(linha('antiga')).toMatchObject({ plano: 'Repouso', assinatura: null })
  })
})
