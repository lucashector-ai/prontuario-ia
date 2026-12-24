/** Falhas achadas na revisão antes de publicar: cada teste reprova se a falha voltar. */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const h = vi.hoisted(() => ({ banco: {} as Record<string, any[]> }))
vi.mock('@/lib/servidor', async () => ({ supabaseServidor: (await import('./bancoFalso')).criarBancoFalso(h) }))
vi.mock('@/lib/supabase', async () => ({ supabase: (await import('./bancoFalso')).criarBancoFalso(h) }))
vi.mock('@supabase/supabase-js', async () => ({ createClient: await import('./bancoFalso').then(m => () => m.criarBancoFalso(h)) }))

import { assinarLinkSenha, assinarToken } from '../token'
import { contasDoEmail, marcaDasContas } from '../recuperar-senha'
import { anexoSeguro } from '@/components/sala/regras'
import * as agendamentos from '@/app/api/agendamentos/route'
import * as comandas from '@/app/api/comandas/route'
import * as pacientes from '@/app/api/pacientes/route'
import * as enviar from '@/app/api/whatsapp/enviar/route'
import * as minhaConta from '@/app/api/minha-conta/route'
import * as cadastroClinica from '@/app/api/cadastro-clinica/route'
import * as unidadeDoMedico from '@/app/api/financeiro/medico-unidade/route'
import * as memed from '@/app/api/memed/prescritor/route'
import * as umPaciente from '@/app/api/pacientes/[id]/route'
import * as excluirReceita from '@/app/api/prescricoes/excluir/route'
import { faixaDoExame } from '@/components/exames/faixa'
import { separar } from '@/components/pacientes/ficha/Lateral'
import * as trocarSenha from '@/app/api/reset-password/route'

const MEDICO = { sub: 'm1', tipo: 'medico' as const, clinica_id: 'cA', medico_id: 'm1' }
const RECEPCAO = { sub: 'r1', tipo: 'medico' as const, clinica_id: 'cA', medico_id: 'r1' }
const DONO = { sub: 'adm', tipo: 'clinica' as const, clinica_id: 'cA', medico_id: null }

async function req(quem: any, metodo: string, busca = '', corpo?: any) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (quem) headers.authorization = 'Bearer ' + await assinarToken(quem)
  return new NextRequest('http://localhost/api/x' + busca, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined })
}

beforeAll(() => { process.env.SUPABASE_JWT_SECRET = 'segredo-de-teste-com-tamanho-suficiente-123456' })
beforeEach(() => {
  h.banco = {
    medicos: [
      { id: 'm1', clinica_id: 'cA', cargo: 'medico', email: 'ana@x.com', senha_hash: 'antiga', ativo: true },
      { id: 'm2', clinica_id: 'cA', cargo: 'medico' }, { id: 'r1', clinica_id: 'cA', cargo: 'recepcionista' }, { id: 'm3', clinica_id: 'cB', cargo: 'medico' },
    ],
    clinica_admins: [], pacientes: [],
    agendamentos: [{ id: 'agB', medico_id: 'm3', paciente_id: 'pB' }],
    comandas: [{ id: 'k1', clinica_id: 'cA', profissional_id: 'm1' }, { id: 'k2', clinica_id: 'cB', profissional_id: 'm3' }],
    whatsapp_config: [
      { medico_id: 'm1', ativo: true, access_token: 't1', phone_number_id: 'n1' }, { medico_id: 'm2', ativo: true, access_token: 't2', phone_number_id: 'n2' },
    ],
  }
})

describe('listas não vazam dados de outra clínica', () => {
  it('agendamentos só com a clínica é recusado, porque o filtro não existe', async () => {
    expect((await agendamentos.GET(await req(DONO, 'GET', '?clinica_id=cA'))).status).toBe(400)
  })
  it('comandas filtra pelo médico e recusa quem não diz de quem são', async () => {
    const r = await comandas.GET(await req(MEDICO, 'GET', '?medico_id=m1'))
    expect((await r.json()).comandas.map((c: any) => c.id)).toEqual(['k1'])
    expect((await comandas.GET(await req(MEDICO, 'GET', '?medico_ids=m1'))).status).toBe(400)
  })
})

describe('/api/pacientes', () => {
  it('"definir no primeiro atendimento" fica sem médico', async () => {
    await pacientes.POST(await req(MEDICO, 'POST', '', { nome: 'Ana', medico_id: null }))
    expect(h.banco.pacientes[0]).toMatchObject({ medico_id: null, clinica_id: 'cA' })
  })
  it('sem o campo, fica com quem atende; recepção nunca vira o médico', async () => {
    await pacientes.POST(await req(MEDICO, 'POST', '', { nome: 'Ana' }))
    await pacientes.POST(await req(RECEPCAO, 'POST', '', { nome: 'Bia' }))
    expect(h.banco.pacientes.map(p => p.medico_id)).toEqual(['m1', null])
  })
})

it('/api/whatsapp/enviar usa o número do próprio médico, não o do colega', async () => {
  const rede = vi.fn(async (..._a: any[]) => new Response('{}'))
  vi.stubGlobal('fetch', rede)
  await enviar.POST(await req(DONO, 'POST', '', { medico_id: 'm2', telefone: '5511999990000', texto: 'oi' }))
  vi.unstubAllGlobals()
  expect(String(rede.mock.calls[0][0])).toContain('/n2/')
})

it('o link de trocar senha vale uma vez, mesmo com dois pedidos juntos', async () => {
  const { contas } = await contasDoEmail('ana@x.com')
  const token = await assinarLinkSenha('ana@x.com', await marcaDasContas(contas))
  const pedir = async (senha: string) => (await trocarSenha.POST(await req(null, 'POST', '', { token, senha }))).status
  expect((await Promise.all([pedir('Senha1234'), pedir('Outra1234')])).sort()).toEqual([200, 400])
  expect(await pedir('Terceira123')).toBe(400)
})

it('anexo da videochamada: só imagem e PDF embutidos', () => {
  for (const ok of ['data:image/png;base64,AA', 'data:application/pdf;base64,AA', 'blob:https://x/1']) expect(anexoSeguro(ok)).toBe(true)
  for (const ruim of ['javascript:alert(1)', 'https://site.com/x.pdf', 'data:text/html,<script>', 'data:application/pdfx,1', '', null]) expect(anexoSeguro(ruim)).toBe(false)
})

/** A migration 0036 tira do navegador as colunas de senha: `select('*')` em médicos passa a falhar. */
it('nenhuma tela pede todas as colunas de médicos', () => {
  const lista = (pasta: string) => (readdirSync(join(process.cwd(), pasta), { recursive: true }) as string[])
    .filter(f => /\.tsx?$/.test(f) && !f.startsWith('api/')).map(f => join(process.cwd(), pasta, f))
  const ruins = [...lista('app'), ...lista('components')].filter(f => /from\(['"]medicos['"]\)\s*\.select\((['"]\*|\))/.test(readFileSync(f, 'utf8')))
  expect(ruins).toEqual([])
})

it('o relatório mensal escapa tudo o que vem de paciente, médico ou IA', () => {
  const s = readFileSync(join(process.cwd(), 'app/api/pdf-relatorio-mensal/route.ts'), 'utf8')
  const html = s.slice(s.indexOf('<!DOCTYPE'))
  expect(html.match(/\$\{(?!esc\()[^}]*\b(nome|motivo|resumoIA|especialidade|clinica|descricao)\b[^}]*\}/g) || []).toEqual([])
})

it('e-mail com curinga não encontra a conta de outra pessoa', async () => {
  for (const curinga of ['*@x.com', 'an*@x.com', '%@x.com', '___@x.com', '*', '']) expect((await contasDoEmail(curinga)).contas).toEqual([])
  expect((await contasDoEmail(' ANA@x.com ')).contas).toHaveLength(1)
})

/** O "*" não tem escape na API do banco: todo e-mail passa por emailExato antes do ilike. */
it('toda busca por e-mail usa emailExato', () => {
  const ruins = ['app', 'lib'].flatMap(p => (readdirSync(join(process.cwd(), p), { recursive: true }) as string[]).filter(f => /\.tsx?$/.test(f) && !f.includes('__tests__')).map(f => join(process.cwd(), p, f)))
    .filter(f => /ilike\(['"]email['"], (?!emailExato\()|email\.ilike/.test(readFileSync(f, 'utf8')))
  expect(ruins).toEqual([])
})

it('médico só é ligado a unidade da própria clínica', async () => {
  h.banco.unidades = [{ id: 'uA', clinica_id: 'cA' }, { id: 'uB', clinica_id: 'cB' }]
  const ligar = async (unidade_id: string | null) => (await unidadeDoMedico.PATCH(await req(DONO, 'PATCH', '', { medico_id: 'm1', unidade_id }))).status
  expect([await ligar('uB'), await ligar('nada'), await ligar('uA'), await ligar(null)]).toEqual([403, 403, 200, 200])
})

it('token da Memed só para o próprio médico ou a conta da clínica', async () => {
  const pedir = async (quem: any) => (await memed.POST(await req(quem, 'POST', '', { medico_id: 'm1' }))).status
  expect(await pedir({ ...MEDICO, sub: 'm2', medico_id: 'm2' })).toBe(403)
  expect(await pedir(RECEPCAO)).toBe(403)
  expect(await pedir(MEDICO)).not.toBe(403)
  expect(await pedir(DONO)).not.toBe(403)
})

it('excluir paciente: recepção e colega não podem, em nenhuma das duas rotas', async () => {
  const excluir = async (quem: any) => {
    h.banco.pacientes = [{ id: 'p1', clinica_id: 'cA', medico_id: 'm1' }]
    const a = (await umPaciente.DELETE(await req(quem, 'DELETE'), { params: { id: 'p1' } })).status
    h.banco.pacientes = [{ id: 'p1', clinica_id: 'cA', medico_id: 'm1' }]
    return [a, (await pacientes.DELETE(await req(quem, 'DELETE', '?id=p1'))).status]
  }
  expect(await excluir(RECEPCAO)).toEqual([403, 403])
  expect(await excluir({ ...MEDICO, sub: 'm2', medico_id: 'm2' })).toEqual([403, 403])
  expect(await excluir(MEDICO)).toEqual([200, 200])
  expect(await excluir(DONO)).toEqual([200, 200])
})

it('receita excluída na Memed não marca a de outra clínica com o mesmo número', async () => {
  h.banco.prescricoes = [{ id: 'rA', clinica_id: 'cA', medico_id: 'm1', prescricao_id_numerico: '9' }, { id: 'rB', clinica_id: 'cB', medico_id: 'm3', prescricao_id_numerico: '9' }]
  expect((await excluirReceita.POST(await req(MEDICO, 'POST', '', { prescricao_id_numerico: 9 }))).status).toBe(200)
  expect(h.banco.prescricoes.map(r => !!r.excluida)).toEqual([true, false])
})

it('faixa do exame: idade na referência não vira limite; itens repetidos da ficha saem uma vez', () => {
  expect(faixaDoExame('4', '< 5 (18 anos ou mais)')).toBeNull()
  expect(faixaDoExame('4', '3 a 5')).not.toBeNull()
  expect(separar('dipirona; Dipirona\nLátex')).toEqual(['Dipirona', 'Látex'])
})

it('editar paciente não tira o cadastro da clínica nem do médico', async () => {
  h.banco.pacientes = [{ id: 'p1', clinica_id: 'cA', medico_id: 'm1', nome: 'Ana' }]
  const r = await umPaciente.PATCH(await req(RECEPCAO, 'PATCH', '', { nome: 'Ana B', clinica_id: null, medico_id: null }), { params: { id: 'p1' } })
  expect(r.status).toBe(200)
  expect(h.banco.pacientes[0]).toMatchObject({ nome: 'Ana B', clinica_id: 'cA', medico_id: 'm1' })
})

it('conta de clínica não nasce com o e-mail de um médico', async () => {
  const r = await cadastroClinica.POST(await req(null, 'POST', '', { clinica: { nome: 'Nova', email: 'nova@x.com' }, admin: { email: 'ANA@x.com', senha: 'Senha1234' } }))
  expect(r.status).toBe(400)
  expect(h.banco.clinicas || []).toEqual([])
})

describe('excluir a própria conta', () => {
  const excluir = async (quem: any, email: string) => (await minhaConta.DELETE(await req(quem, 'DELETE', '', { email }))).status
  const iniciar = (sozinho = true) => { if (sozinho) { h.banco.medicos.forEach(m => { if (m.id !== 'm1' && m.clinica_id === MEDICO.clinica_id) m.clinica_id = 'outra' }); h.banco.clinica_admins = [] } h.banco.comandas = []; h.banco.pacientes = [{ id: 'p1', medico_id: 'm1' }, { id: 'p2', medico_id: 'm2' }]; h.banco.consultas = [{ id: 'c1', medico_id: 'm1' }, { id: 'c2', medico_id: 'm2' }] }
  it('apaga só o que é de quem pediu', async () => {
    iniciar()
    expect(await excluir(MEDICO, 'Ana@x.com')).toBe(200)
    expect([h.banco.medicos.some(m => m.id === 'm1'), h.banco.medicos.some(m => m.id === 'm2')]).toEqual([false, true])
    expect([h.banco.pacientes.map(p => p.id), h.banco.consultas.map(c => c.id)]).toEqual([['p2'], ['c2']])
  })
  it('quem trabalha numa clínica com mais gente não leva os pacientes dela', async () => {
    iniciar(false)
    expect(await excluir(MEDICO, 'ana@x.com')).toBe(403)
    expect([h.banco.medicos.length, h.banco.pacientes.length, h.banco.consultas.length]).toEqual([4, 2, 2])
  })
  it('recusa sem login, e-mail errado, conta da clínica e quem tem receita, sem apagar nada', async () => {
    iniciar()
    expect([await excluir(null, 'ana@x.com'), await excluir(MEDICO, 'outra@x.com'), await excluir(DONO, 'ana@x.com')]).toEqual([401, 400, 403])
    h.banco.prescricoes = [{ id: 'r', medico_id: 'm1' }]
    expect(await excluir(MEDICO, 'ana@x.com')).toBe(409)
    expect([h.banco.medicos.length, h.banco.pacientes.length, h.banco.consultas.length]).toEqual([4, 2, 2])
  })
})

/** A migration 0036 também tira do navegador o direito de criar e excluir médicos. */
it('nenhuma tela cria ou exclui médico direto no banco', () => {
  const ruins = ['app', 'components'].flatMap(p => (readdirSync(join(process.cwd(), p), { recursive: true }) as string[]).filter(f => /\.tsx?$/.test(f) && !f.startsWith('api/')).map(f => join(process.cwd(), p, f)))
    .filter(f => /from\(['"]medicos['"]\)\s*\.(delete|insert|upsert)/.test(readFileSync(f, 'utf8')))
  expect(ruins).toEqual([])
})
