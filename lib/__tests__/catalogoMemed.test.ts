/** Remédio dito na consulta → opções do catálogo da Memed (formato real das respostas, dados de exemplo). */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const h = vi.hoisted(() => ({ banco: {} as Record<string, any[]> }))
vi.hoisted(() => { process.env.MEMED_API_KEY = 'chave-de-teste'; process.env.MEMED_SECRET_KEY = 'segredo-de-teste'; process.env.MEMED_API_URL = 'https://memed.teste/v1' })
vi.mock('@/lib/servidor', async () => ({ supabaseServidor: (await import('./bancoCompleto')).criarBancoCompleto(h) }))
vi.mock('@/lib/supabase', async () => ({ supabase: (await import('./bancoCompleto')).criarBancoCompleto(h) }))
import { assinarToken } from '../token'
import { buscas, doses, opcoesDoCatalogo } from '../memed/catalogo'
import * as catalogo from '@/app/api/memed/catalogo/route'

const ap = (id: string, titulo: string, descricao: string, extra: any = {}) => ({ id, type: 'apresentacoes', attributes: { titulo, descricao, subtitulo: 'Comprimido (20un)', fabricante: 'Lab ' + id, titularidade: 'Similar', receituario: 'Simples', status: 'Ativo', ...extra } })
const TUDO = [
  ap('amx', 'Amoxil 500mg', 'Amoxicilina 500mg', { receituario: 'Antibióticos-2 vias' }),
  ap('clav', 'Clavulin BD', 'Amoxicilina 875mg + Clavulanato de potássio 125mg', { receituario: 'Antibióticos-2 vias' }),
  ap('par', 'Paracetamol 500mg', 'Paracetamol 500mg', { titularidade: 'Genérico' }),
  ap('cod', 'Paracetamol + Fosfato de codeína', 'Paracetamol 500mg + Fosfato de codeína 30mg', { receituario: 'Especial-2 vias' }),
  ap('dipsol', 'Dipirona sódica 500mg/mL', 'Dipirona sódica 500mg/mL'),
  ap('dip1', 'Novalgina 1g', 'Dipirona 1g'),
  ap('dipcaf', 'Dor Teste', 'Dipirona sódica 500mg + Cafeína 50mg'),
  ap('ser', 'Cloridrato de sertralina 50mg', 'Cloridrato de sertralina 50mg', { receituario: 'Especial-2 vias' }),
  ap('duplo', 'Combinado Teste', 'Cloridrato de sertralina 50mg + Cloridrato de teste 5mg'),
  ap('eso', 'Esomeprazol 20mg', 'Esomeprazol magnésico 20mg'),
  ap('velho', 'Ibuprofeno 600mg', 'Ibuprofeno 600mg', { status: 'Inativo' }),
]
const ids = (nome: string) => opcoesDoCatalogo(nome, TUDO).map(o => o.id).sort()

describe('remédio dito → catálogo', () => {
  it('lê a dose do mesmo jeito que o catálogo', () => {
    expect(doses('Dipirona 1 g')).toEqual(doses('dipirona 1.000 mg'))
    expect(doses('amoxicilina 250 mg/5 ml')).toEqual(doses('Amoxicilina 50mg/mL'))
    expect(doses('Losartana 50 mg/dia')).toEqual(['50mg'])
    expect(doses('Digoxina 0.125 mg')).toEqual(doses('Digoxina 0,125mg'))
    expect(doses('Benzetacil 1.200.000 UI')).toEqual(['1200000ui'])
    expect(doses('500 mg')).not.toEqual(doses('500mg/mL'))
  })
  it('procura com a dose grudada e depois só pelo nome', () => {
    expect(buscas('Amoxicilina 500 mg')).toEqual(['amoxicilina 500mg', 'amoxicilina'])
    expect(buscas('Losartana')).toEqual(['losartana'])
    expect(buscas('x')).toEqual([])
  })
  it('só oferece o mesmo remédio, na mesma dose', () => {
    expect(ids('Amoxicilina 500 mg')).toEqual(['amx'])
    expect(ids('Amoxicilina 250 mg')).toEqual([])
    expect(ids('Paracetamol 500 mg')).toEqual(['par'])
    expect(ids('Dipirona sódica')).toEqual(['dipsol'])
    expect(ids('Dipirona 500 mg')).toEqual([])
    expect(ids('Omeprazol 20 mg')).toEqual([])
    expect(ids('Ibuprofeno 600 mg')).toEqual([])   // fora de linha
  })
  it('acha por marca, por combinação e com o sal na frente', () => {
    expect(ids('Novalgina 1 g')).toEqual(['dip1'])
    expect(ids('Clavulin')).toEqual(['clav'])
    expect(ids('Amoxicilina 875 mg + clavulanato 125 mg')).toEqual(['clav'])
    expect(ids('Paracetamol com codeína')).toEqual(['cod'])
    expect(ids('Sertralina 50 mg')).toEqual(['ser'])
    expect(ids('Cloridrato de sertralina 50 mg')).toEqual(['ser'])
  })
  it('diz quais são com retenção, genérico primeiro, sem repetir', () => {
    expect(opcoesDoCatalogo('amoxicilina', TUDO)[0]).toMatchObject({ id: 'amx', retencao: true })
    expect(opcoesDoCatalogo('paracetamol', TUDO)[0].retencao).toBe(false)
    const l = opcoesDoCatalogo('Xarope teste', [])
    expect(l).toEqual([])
    const g = [ap('a', 'Losartana 50mg', 'Losartana 50mg'), ap('b', 'Losartana 50mg', 'Losartana 50mg', { titularidade: 'Genérico' }), { ...ap('c', 'Losartana 50mg', 'Losartana 50mg'), attributes: ap('a', 'Losartana 50mg', 'Losartana 50mg').attributes }]
    expect(opcoesDoCatalogo('losartana', g).map(o => o.id)).toEqual(['b', 'a'])
  })
})

describe('/api/memed/catalogo', () => {
  let urls: URL[], responder: (q: string) => Response
  beforeAll(() => { process.env.SUPABASE_JWT_SECRET = 'segredo-de-teste-com-tamanho-suficiente-123456' })
  beforeEach(() => {
    urls = []; responder = q => new Response(JSON.stringify({ data: q === 'amoxicilina' ? TUDO : [] }))
    h.banco = { memed_tokens: [{ medico_id: 'm1', memed_token: 'token-da-m1' }], clinicas: [{ id: 'cA' }], medicos: [{ id: 'm1', clinica_id: 'cA', cargo: 'medico' }, { id: 'm2', clinica_id: 'cA', cargo: 'medico' }] }
    vi.stubGlobal('fetch', async (u: string) => { const url = new URL(u); urls.push(url); return responder(url.searchParams.get('filter[q]')!) })
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const pedir = async (medico_id: string, nomes: any) => {
    const t = await assinarToken({ sub: 'm1', tipo: 'medico', clinica_id: 'cA', medico_id: 'm1' })
    const r = await catalogo.POST(new NextRequest('http://localhost/x', { method: 'POST', headers: { authorization: 'Bearer ' + t }, body: JSON.stringify({ medico_id, nomes }) }))
    return { status: r.status, d: await r.json() }
  }
  it('sem resultado com a dose, tenta só o nome; o que não achou fica de fora', async () => {
    const { status, d } = await pedir('m1', ['Amoxicilina 500 mg', 'Remédio Inexistente'])
    expect(status).toBe(200)
    expect(Object.keys(d.opcoes)).toEqual(['Amoxicilina 500 mg'])
    expect(urls.map(u => u.searchParams.get('filter[q]')).filter(q => q!.startsWith('amox'))).toEqual(['amoxicilina 500mg', 'amoxicilina'])
    // Pelo token do médico: com as chaves, o código do remédio não serve para a receita
    expect(urls.every(u => u.searchParams.get('token') === 'token-da-m1' && !u.searchParams.has('secret-key'))).toBe(true)
  })
  it('nome comprido continua achando as opções dele', async () => {
    const nome = 'Amoxicilina 500 mg' + ' cápsula oral'.repeat(12)
    expect(Object.keys((await pedir('m1', [nome])).d.opcoes)).toEqual([nome])
  })
  it('médico que ainda não abriu a Memed: segue sem opções, sem consultar', async () => {
    h.banco.memed_tokens = []
    expect((await pedir('m1', ['Amoxicilina'])).d).toEqual({ opcoes: {} })
    expect(urls).toHaveLength(0)
  })
  it('Memed fora do ar não impede de receitar', async () => {
    responder = () => new Response('x', { status: 500 })
    expect(await pedir('m1', ['Amoxicilina'])).toEqual({ status: 200, d: { opcoes: {} } })
  })
  it('não procura em nome de um colega, e aguenta pedido torto', async () => {
    expect((await pedir('m2', ['Amoxicilina'])).status).toBe(403)
    expect(urls).toHaveLength(0)
    expect((await pedir('m1', 'x')).d).toEqual({ opcoes: {} })
  })
})
