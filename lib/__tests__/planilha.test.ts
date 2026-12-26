import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { utils, write, type BookType } from 'xlsx'

const h = vi.hoisted(() => ({ banco: {} as Record<string, any[]> }))
vi.mock('@/lib/servidor', async () => ({ supabaseServidor: (await import('./bancoCompleto')).criarBancoCompleto(h) }))

import { assinarToken } from '../token'
import { lerPlanilha } from '../planilha'
import { POST } from '@/app/api/pacientes/importar/route'

const txt = (v: string) => ({ t: 's', v }), num = (v: number, z?: string) => ({ t: 'n', v, ...(z ? { z } : {}) })
const arquivo = (aba: any, bookType: BookType = 'xlsx', extra = {}): ArrayBuffer => write({ SheetNames: ['P'], Sheets: { P: aba }, ...extra }, { type: 'array', bookType })
const bytes = (t: string) => new TextEncoder().encode(t).buffer as ArrayBuffer

/** 31121 é como o Excel guarda 15/03/1985; o CPF 012.345.678-90 vira número e perde o zero. */
const ABA = {
  '!ref': 'A1:E3', A1: txt('Nome completo'), B1: txt('Data de nascimento'), C1: txt('CPF'), D1: txt('Celular'), E1: txt('Carteirinha'),
  A2: txt('Ana Souza'), B2: num(31121, 'dd/mm/yyyy'), C2: num(1234567890), D2: num(11999998888), E2: num(12345678, '0000000000'),
  A3: txt('Beto Lima'), B3: txt('05/03/1985'), C3: txt('111.444.777-35'), D3: txt('(11) 98888-7777'),
}

describe('lerPlanilha', () => {
  it.each(['xlsx', 'biff8'] as BookType[])('%s: data vira AAAA-MM-DD, texto e zeros à esquerda ficam como estão', tipo => {
    expect(lerPlanilha(arquivo(ABA, tipo))).toEqual([
      { 'Nome completo': 'Ana Souza', 'Data de nascimento': '1985-03-15', CPF: 1234567890, Celular: 11999998888, Carteirinha: '0012345678' },
      { 'Nome completo': 'Beto Lima', 'Data de nascimento': '05/03/1985', CPF: '111.444.777-35', Celular: '(11) 98888-7777', Carteirinha: '' },
    ])
  })

  it('arquivo do Mac antigo (datas contadas de 1904)', () => {
    const aba = { '!ref': 'A1:A2', A1: txt('nascimento'), A2: num(31121 - 1462, 'dd/mm/yyyy') }
    expect(lerPlanilha(arquivo(aba, 'xlsx', { Workbook: { WBProps: { date1904: true } } }))).toEqual([{ nascimento: '1985-03-15' }])
  })

  it('.xls que é uma tabela em HTML não troca dia por mês nem perde o zero do CPF', () => {
    const t = '<html><meta charset="utf-8"><table><tr><td>nome</td><td>nascimento</td><td>cpf</td></tr><tr><td>João</td><td>05/03/1985</td><td>01234567890</td></tr></table></html>'
    expect(lerPlanilha(bytes(t))).toEqual([{ nome: 'João', nascimento: '05/03/1985', cpf: '01234567890' }])
  })

  it('vazia devolve nada; estragada explica em português', () => {
    expect(lerPlanilha(arquivo(utils.aoa_to_sheet([])))).toEqual([])
    expect(() => lerPlanilha(bytes('PK\u0003\u0004lixo'))).toThrow('Não foi possível ler a planilha')
  })

  it('coluna com nome perigoso não altera os outros objetos do programa', () => {
    lerPlanilha(arquivo({ '!ref': 'A1:B2', A1: txt('__proto__'), B1: txt('nome'), A2: txt('x'), B2: txt('Ana') }))
    expect(Object.getPrototypeOf({})).toBe(Object.prototype)
    expect(Object.keys(Object.prototype)).toEqual([])
  })
})

describe('importar pacientes do Excel', () => {
  beforeAll(() => { process.env.SUPABASE_JWT_SECRET = 'segredo-de-teste-com-tamanho-suficiente-123456' })
  beforeEach(() => { h.banco = { medicos: [{ id: 'm1', clinica_id: 'cA', cargo: 'medico', ativo: true }], pacientes: [] } })
  const enviar = async (linhas: any[], modo: string) => {
    const headers = { 'Content-Type': 'application/json', authorization: 'Bearer ' + await assinarToken({ sub: 'm1', tipo: 'medico', clinica_id: 'cA', medico_id: 'm1' }) }
    return (await POST(new NextRequest('http://localhost/api/pacientes/importar', { method: 'POST', headers, body: JSON.stringify({ medico_id: 'm1', linhas, modo, atualizar_existentes: true }) }))).json()
  }

  it('a ficha recebe nascimento, CPF com o zero, telefone e carteirinha; importar de novo não duplica', async () => {
    const linhas = lerPlanilha(arquivo(ABA))
    expect(await enviar(linhas, 'preview')).toMatchObject({ total: 2, validos: 2, invalidos: 0 })
    expect(await enviar(linhas, 'import')).toMatchObject({ inseridos: 2 })
    expect(h.banco.pacientes).toMatchObject([
      { nome: 'Ana Souza', data_nascimento: '1985-03-15', cpf: '012.345.678-90', telefone: '(11) 99999-8888', nr_carteirinha: '0012345678', clinica_id: 'cA' },
      { nome: 'Beto Lima', data_nascimento: '1985-03-05', cpf: '111.444.777-35', telefone: '(11) 98888-7777' },
    ])
    expect(await enviar(linhas, 'import')).toMatchObject({ inseridos: 0, pulados: 2 })
  })

  it('CPF curto só ganha zeros quando os dígitos conferem', async () => {
    await enviar([{ nome: 'Caio Reis', cpf: 1234567891 }], 'import')
    expect(h.banco.pacientes[0].cpf).toBeNull()
  })
})
