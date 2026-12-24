/** Conta nova, limites de plano e dados da clínica: o que precisa valer antes de vender. */
import { readFileSync } from 'node:fs'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const h = vi.hoisted(() => ({ banco: {} as Record<string, any[]> }))
vi.mock('@/lib/servidor', async () => ({ supabaseServidor: (await import('./bancoFalso')).criarBancoFalso(h) }))
vi.mock('@supabase/supabase-js', async () => ({ createClient: await import('./bancoFalso').then(m => () => m.criarBancoFalso(h)) }))
vi.mock('@/lib/email', () => ({ enviarEmail: async () => ({ ok: false }), escaparHtml: String }))

import { assinarToken } from '../token'
import { recursoLiberado, semVaga } from '../planos'
import { veClinicaToda } from '../cargos'
import * as medicos from '@/app/api/medicos/route'
import * as umMedico from '@/app/api/medicos/[id]/route'
import * as minhaClinica from '@/app/api/minha-clinica/route'
import * as minhaConta from '@/app/api/minha-conta/route'
import * as unidades from '@/app/api/unidades/route'

const DONO = { sub: 'adm', tipo: 'clinica' as const, clinica_id: 'cA', medico_id: null }
const RECEPCAO = { sub: 'r1', tipo: 'medico' as const, clinica_id: 'cA', medico_id: 'r1' }
const req = async (quem: any, metodo: string, corpo?: any) => new NextRequest('http://localhost/api/x', {
  method: metodo, headers: { 'Content-Type': 'application/json', authorization: 'Bearer ' + await assinarToken(quem) }, body: corpo ? JSON.stringify(corpo) : undefined,
})
const novo = (n: number, cargo = 'medico') => ({ nome: 'Pessoa ' + n, email: `p${n}@x.com`, senha: 'Senha1234', cargo, crm: '1-SP', especialidade: 'Clínica' })

beforeAll(() => { process.env.SUPABASE_JWT_SECRET = 'segredo-de-teste-com-tamanho-suficiente-123456' })
beforeEach(() => {
  h.banco = {
    clinicas: [{ id: 'cA', plano: 'gratis', nome: 'A' }, { id: 'cB', plano: 'pro', nome: 'B' }],
    clinica_admins: [{ id: 'adm', clinica_id: 'cA', email: 'dono@x.com', ativo: true }], medicos: [], organizacoes: [], usuarios: [], vinculos: [],
  }
})

describe('equipe cabe no plano', () => {
  it('clínica no Grátis cadastra 1 profissional, e só 1', async () => {
    expect((await medicos.POST(await req(DONO, 'POST', novo(1)))).status).toBeLessThan(300)
    h.banco.medicos.forEach(m => Object.assign(m, { ativo: true, clinica_id: 'cA' }))
    const r = await medicos.POST(await req(DONO, 'POST', novo(2)))
    expect(r.status).toBe(403)
    expect((await r.json()).error).toContain('1 profissional')
  })
  it('reativar alguém não passa por cima do limite', async () => {
    h.banco.medicos = [{ id: 'm1', clinica_id: 'cA', cargo: 'medico', ativo: true }, { id: 'm2', clinica_id: 'cA', cargo: 'medico', ativo: false }]
    expect((await umMedico.PATCH(await req(DONO, 'PATCH', { ativo: true }), { params: { id: 'm2' } })).status).toBe(403)
    expect(h.banco.medicos[1].ativo).toBe(false)
    expect((await umMedico.PATCH(await req(DONO, 'PATCH', { nome: 'Ana' }), { params: { id: 'm1' } })).status).toBe(200)
  })
  it('os limites são os anunciados no site', () => {
    const eq = (n: number, cargo = 'medico') => Array.from({ length: n }, () => ({ cargo }))
    expect(semVaga('clinica', eq(2), 'medico')).toBeNull()
    expect(semVaga('clinica', eq(3), 'medico')).toContain('3 profissionais')
    expect(semVaga('clinica', eq(3), 'medico', 1)).toBeNull()                    // profissional adicional comprado
    expect(semVaga('clinica', [...eq(3), ...eq(7, 'recepcionista')], 'recepcionista')).toContain('10 pessoas')
    expect(semVaga('pro', eq(200, 'recepcionista'), 'recepcionista')).toBeNull()
    expect(semVaga(null, eq(50), 'medico')).toBeNull()                           // conta antiga, sem plano
    expect(recursoLiberado('solo', 'atendimento')).toBe(false)
    expect(recursoLiberado('clinica', 'atendimento')).toBe(true)
    expect(recursoLiberado('clinica', 'exames')).toBe(false)
    expect(recursoLiberado('pro', 'exames')).toBe(true)
  })
  it('unidades só no Pro, também pelo servidor', async () => {
    h.banco.clinicas[0].plano = 'clinica'; h.banco.clinicas[0].organizacao_id = 'o1'; h.banco.clinicas[0].tipo = 'clinica'
    expect((await unidades.POST(await req(DONO, 'POST', { nome: 'Filial' })))!.status).toBe(402)
  })
})

describe('dados da clínica', () => {
  it('quem administra muda o cadastro, e o plano nunca vai junto', async () => {
    expect((await minhaClinica.PATCH(await req(DONO, 'PATCH', { nome: 'Nova', plano: 'pro', ativo: true, organizacao_id: 'x', clinica_id: 'cB' }))).status).toBe(200)
    expect(h.banco.clinicas[0]).toEqual({ id: 'cA', plano: 'gratis', nome: 'Nova' })
    expect(h.banco.clinicas[1].nome).toBe('B')
  })
  it('a recepção não muda, e o logo precisa ser imagem', async () => {
    h.banco.medicos = [{ id: 'r1', clinica_id: 'cA', cargo: 'recepcionista', ativo: true }]
    expect((await minhaClinica.PATCH(await req(RECEPCAO, 'PATCH', { nome: 'X' }))).status).toBe(403)
    expect((await minhaClinica.PATCH(await req(DONO, 'PATCH', { logo_url: 'data:text/html;base64,AAA' }))).status).toBe(400)
  })
  it('o começo da conta da clínica termina de verdade', async () => {
    expect((await minhaConta.PATCH(await req(DONO, 'PATCH', { onboarding_concluido: true }))).status).toBe(200)
    expect(h.banco.clinica_admins[0].onboarding_concluido).toBe(true)
  })
  it('nenhuma tela grava em clinicas pelo navegador (a 0037 tira essa permissão)', () => {
    const { execSync } = require('node:child_process')
    const achados = execSync(`grep -rnE "from\\\\('clinicas'\\\\)\\\\.(update|insert|delete|upsert)|from\\\\('clinicas'\\\\)\\\\.select\\\\('\\\\*'" app components --include=*.ts --include=*.tsx | grep -v "app/api/" || true`).toString()
    expect(achados).toBe('')
  })
})

describe('WhatsApp não mistura clínicas', () => {
  const fonte = readFileSync('app/api/whatsapp/route.ts', 'utf8')
  it('número desconhecido não cai em um médico qualquer', () => {
    expect(fonte).not.toMatch(/from\('medicos'\)\s*\.select\('id'\)\s*\.eq\('ativo', true\)\s*\.limit\(1\)/)
  })
  it('a Sofia só cita médicos da clínica da conversa', () => {
    expect(fonte).toMatch(/\.select\('id, nome, especialidade'\)\s*\.eq\('clinica_id', clinicaDaConversa/)
  })
  it('a resposta da pré-consulta fica no agendamento de quem escreveu', () => {
    for (const trecho of fonte.split(".eq('pre_consulta_enviada', true)").slice(0, -1)) expect(trecho.slice(-120)).toContain("paciente_id")
  })
})

it('quem administra e atende vê a clínica toda; médico comum, não', () => {
  expect([veClinicaToda('admin'), veClinicaToda('recepcionista'), veClinicaToda(null, true), veClinicaToda('medico')]).toEqual([true, true, true, false])
})
