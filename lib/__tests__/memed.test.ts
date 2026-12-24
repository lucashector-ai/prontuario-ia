/** O módulo da Memed no navegador (simulado: guarda os comandos na ordem) e a rota do token (a Memed é simulada). */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const h = vi.hoisted(() => ({ banco: {} as Record<string, any[]> }))
vi.hoisted(() => { process.env.MEMED_API_KEY = 'chave-de-teste'; process.env.MEMED_SECRET_KEY = 'segredo-de-teste'; process.env.MEMED_API_URL = 'https://memed.teste/v1' })
vi.mock('@/lib/servidor', async () => ({ supabaseServidor: (await import('./bancoCompleto')).criarBancoCompleto(h) }))
vi.mock('@/lib/supabase', async () => ({ supabase: (await import('./bancoCompleto')).criarBancoCompleto(h) }))
import { assinarToken } from '../token'
import * as prescritor from '@/app/api/memed/prescritor/route'

afterEach(() => { vi.unstubAllGlobals() })

describe('módulo da Memed', () => {
  const JOANA = { id: 'p1', nome: 'Joana Teste', cpf: '123.456.789-09', data_nascimento: '1990-05-15', sexo: 'F', telefone: '+55 11 98888-7777' }
  const PEDRO = { id: 'p2', nome: 'Pedro Teste' }
  let m: typeof import('../memed/modulo'), comandos: any[], ouvintes: Record<string, ((d: any) => void)[]>, scripts: any[]
  const avisar = (evento: string, d: any) => (ouvintes[evento] || []).forEach(f => f(d))
  const impressa = (id: string | null, numero = 1) => ({ prescricao: { id: numero, paciente: id ? { external_id: id } : {} } })

  beforeEach(async () => {
    vi.resetModules()
    comandos = []; ouvintes = {}; scripts = []
    const janela: any = {
      MdHub: {
        command: { send: async (mod: string, cmd: string, d: any) => { comandos.push([cmd, d]) } },
        module: { show: async () => { comandos.push(['show']) }, hide: () => { comandos.push(['hide']) } },
        event: { add: (e: string, f: any) => { (ouvintes[e] ||= []).push(f) } },   // acumula, como o de verdade
      },
    }
    vi.stubGlobal('window', janela)
    vi.stubGlobal('document', {
      createElement: () => ({ setAttribute(k: string, v: string) { (this as any)[k] = v } }),
      body: { appendChild: (s: any) => { scripts.push(s); janela.MdSinapsePrescricao = { event: { add: (_: string, f: any) => setTimeout(() => f({ name: 'plataforma.prescricao' }), 0) } } } },
    })
    m = await import('../memed/modulo')
  })
  const abrir = (paciente: any, extra: any = {}) => m.abrirMemed({ medicoId: 'm1', token: 't', paciente, ...extra })

  it('manda o paciente, depois os remédios, depois mostra, e não emite nada', async () => {
    await abrir(JOANA, { itens: [{ nome: 'Amoxicilina 500 mg', posologia: '1 cápsula < 8/8h' }] })
    expect(comandos).toEqual([
      ['setPaciente', { idExterno: 'p1', nome: 'Joana Teste', sexo: 'Feminino', cpf: '12345678909', data_nascimento: '15/05/1990', telefone: '11988887777' }],
      ['addItem', { nome: 'Amoxicilina 500 mg', posologia: '<p>1 cápsula &lt; 8/8h</p>' }], ['show'],
    ])
    expect(scripts[0]['data-token']).toBe('t')
  })
  it('remédio escolhido no catálogo vai pelo id, para sair no receituário certo', async () => {
    await abrir(JOANA, { itens: [{ nome: 'Amoxicilina 500 mg', posologia: '8/8h', memedId: 'amx' }] })
    expect(comandos[1]).toEqual(['addItem', { id: 'amx', posologia: '<p>8/8h</p>' }])
  })
  it('item do catálogo recusado entra como texto, avisa, e a receita abre assim mesmo', async () => {
    const send = window.MdHub.command.send, avisou = vi.fn()
    window.MdHub.command.send = async (mod: string, cmd: string, d: any) => { if (d?.id) throw new Error('Não foi possível inserir'); return send(mod, cmd, d) }
    await abrir(JOANA, { itens: [{ nome: 'Amoxicilina 500 mg', posologia: '8/8h', memedId: 'x' }], aoIrComoTexto: avisou })
    expect(comandos.slice(1)).toEqual([['addItem', { nome: 'Amoxicilina 500 mg', posologia: '<p>8/8h</p>' }], ['show']])
    expect(avisou).toHaveBeenCalledWith(['Amoxicilina 500 mg'])
  })
  it('a receita de uma pessoa nunca cai na ficha de outra', async () => {
    const deJoana = vi.fn(), dePedro = vi.fn()
    await abrir(JOANA, { aoGerar: deJoana }); m.fecharMemed()
    await abrir(PEDRO, { aoGerar: dePedro })
    avisar('prescricaoImpressa', impressa('p2'))
    expect([deJoana.mock.calls.length, dePedro.mock.calls.length]).toEqual([0, 1])
    avisar('prescricaoImpressa', impressa('p1'))   // atrasada, da pessoa anterior
    expect([deJoana.mock.calls.length, dePedro.mock.calls.length]).toEqual([0, 1])
    expect(scripts).toHaveLength(1)
  })
  it('fechar esconde a Memed e reabrir não repete os remédios', async () => {
    const itens = [{ nome: 'A', posologia: '' }]
    await abrir(JOANA, { itens }); m.fecharMemed(); await abrir(JOANA, { itens })
    expect(comandos.filter(c => c[0] === 'addItem')).toHaveLength(1)
    expect(comandos.filter(c => c[0] === 'hide')).toHaveLength(1)
    await abrir(PEDRO, { itens })
    expect(comandos.filter(c => c[0] === 'addItem')).toHaveLength(2)
  })
  it('avisa quando o texto mudou e a Memed ainda tem a versão anterior', async () => {
    expect(await abrir(JOANA, { itens: [{ nome: 'A', posologia: '1' }] })).toBe(false)
    expect(await abrir(JOANA, { itens: [{ nome: 'A', posologia: '1' }] })).toBe(false)
    expect(await abrir(JOANA, { itens: [{ nome: 'A', posologia: '2' }] })).toBe(true)
  })
  it('script que não chega: dá para tentar de novo sem recarregar', async () => {
    vi.useFakeTimers()
    try {
      const doc: any = document, chega = doc.body.appendChild
      doc.createElement = () => ({ setAttribute() {}, remove() {} })
      doc.body.appendChild = () => {}
      const primeira = expect(abrir(JOANA)).rejects.toThrow('demorou demais'); await vi.advanceTimersByTimeAsync(31000); await primeira
      doc.body.appendChild = chega
      const segunda = abrir(JOANA); await vi.advanceTimersByTimeAsync(200); await segunda
      expect(comandos.at(-1)).toEqual(['show'])
    } finally { vi.useRealTimers() }
  })
  it('sair depois de usar a Memed abre o login do zero; sem ela, navega normal', async () => {
    const navegar = vi.fn(), assign = vi.fn(); (window as any).location = { assign }
    await m.irDepoisDeSair('/login', navegar)
    expect(navegar).toHaveBeenCalledWith('/login')
    await abrir(JOANA); m.sairDaMemed(); await m.irDepoisDeSair('/login', navegar)
    expect([navegar.mock.calls.length, assign.mock.calls]).toEqual([1, [['/login']]])
    const trocar = vi.fn(); await m.irDepoisDeSair('/login?expirou=1', trocar, true)
    expect([trocar.mock.calls, assign.mock.calls.length]).toEqual([[['/login?expirou=1']], 1])
  })
  it('não abre no nome de outro médico sem recarregar a página', async () => {
    await abrir(JOANA)
    await expect(abrir(JOANA, { medicoId: 'm2' })).rejects.toThrow('outro médico')
  })
  it('sem CPF e nascimento: avisa, e não inventa sexo nem data', () => {
    expect(m.faltaNoCadastro(PEDRO)).toEqual(['CPF', 'data de nascimento'])
    expect(m.pacienteParaMemed(PEDRO)).toEqual({ idExterno: 'p2', nome: 'Pedro Teste' })
  })
  it('receita excluída na Memed é marcada na ficha; sair da conta limpa a Memed', async () => {
    const f = vi.fn(async (..._: any[]) => new Response('{}')); vi.stubGlobal('fetch', f)
    await abrir(JOANA)
    avisar('prescricaoExcluida', 55)
    expect(JSON.parse(f.mock.calls[0][1].body)).toMatchObject({ prescricao_id_numerico: '55' })
    m.sairDaMemed()
    expect(comandos.at(-1)![0]).toBe('logout')
  })
})

describe('token do médico na Memed', () => {
  let chamadas: { url: string; corpo: any }[], respostas: Response[]
  const memed = (status: number, attributes?: any) => new Response(JSON.stringify(attributes ? { data: { attributes } } : { errors: [{ detail: 'x' }] }), { status })
  const pedir = async (sub = 'm1', medico_id = 'm1') => {
    const t = await assinarToken({ sub, tipo: 'medico', clinica_id: 'cA', medico_id: sub })
    const r = await prescritor.POST(new NextRequest('http://localhost/x', { method: 'POST', headers: { authorization: 'Bearer ' + t }, body: JSON.stringify({ medico_id }) }))
    return { status: r.status, d: await r.json() }
  }
  const ANA = { id: 'm1', clinica_id: 'cA', nome: 'Dra. Ana Lima Souza', crm: 'CRM/SP 12345', cpf: '12345678909', data_nascimento: '1980-01-02', cargo: 'medico', ativo: true, email: 'ana@exemplo.com' }
  beforeAll(() => { process.env.SUPABASE_JWT_SECRET = 'segredo-de-teste-com-tamanho-suficiente-123456' })
  beforeEach(() => {
    chamadas = []; respostas = []
    h.banco = { clinicas: [{ id: 'cA' }], memed_tokens: [], medicos: [{ ...ANA }, { id: 'm2', clinica_id: 'cA', nome: 'Beto Reis', cargo: 'medico' }, { id: 'rec', clinica_id: 'cA', cargo: 'recepcionista' }] }
    vi.stubGlobal('fetch', async (url: string, o: any) => { chamadas.push({ url, corpo: o?.body ? JSON.parse(o.body) : null }); const r = respostas.shift(); if (!r) throw new Error('sem rede'); return r })
  })
  const guardado = (horas: number) => { h.banco.memed_tokens = [{ medico_id: 'm1', memed_token: 'velho', external_id: 'm1', atualizado_em: new Date(Date.now() - horas * 36e5).toISOString() }] }

  it('busca o token atual a cada abertura, mesmo com um guardado', async () => {
    guardado(1); respostas = [memed(200, { token: 'novo', status: 'Ativo' })]
    expect((await pedir()).d.token).toBe('novo')
    expect(h.banco.memed_tokens[0].memed_token).toBe('novo')
  })
  it('Memed fora do ar: usa o guardado recente, nunca o vencido', async () => {
    guardado(1); expect((await pedir()).d).toMatchObject({ token: 'velho', from_cache: true })
    guardado(7); expect((await pedir()).status).toBe(500)
  })
  it('médico novo é cadastrado só com o que está no perfil', async () => {
    respostas = [memed(404), memed(201, { token: 't1', status: 'Em análise' })]
    expect((await pedir()).d.token).toBe('t1')
    const a = chamadas[1].corpo.data
    expect(a.attributes).toEqual({ external_id: 'm1', nome: 'Ana', sobrenome: 'Lima Souza', data_nascimento: '02/01/1980', cpf: '12345678909', board: { board_code: 'CRM', board_number: '12345', board_state: 'SP' }, email: 'ana@exemplo.com' })
    expect(a).not.toHaveProperty('relationships')
  })
  it('falta algo no perfil: pede, sem mandar nada inventado', async () => {
    for (const [campo, valor, texto] of [['cpf', null, 'CPF'], ['crm', '12345', 'CRM'], ['data_nascimento', null, 'nascimento'], ['nome', 'Ana', 'sobrenome']] as const) {
      Object.assign(h.banco.medicos[0], ANA, { [campo]: valor }); chamadas = []; respostas = [memed(404)]
      const r = await pedir()
      expect([r.status, r.d.error.includes(texto), chamadas.length]).toEqual([400, true, 1])
    }
  })
  describe('CPF que já está na Memed com outro id', () => {
    const conflito = () => new Response(JSON.stringify({ errors: [{ detail: 'CPF já cadastrado. Id externo (abcdef12-3456)' }] }), { status: 422 })
    it('é da mesma pessoa: usa o cadastro antigo', async () => {
      respostas = [memed(404), conflito(), memed(200, { token: 'antigo', crm: '012345', uf: 'SP', email: 'Ana@exemplo.com' })]
      expect((await pedir()).d.token).toBe('antigo')
      expect(h.banco.memed_tokens[0].external_id).toBe('abcdef12-3456')
    })
    it('é de outra pessoa: recusa e não guarda o token dela', async () => {
      for (const outro of [{ crm: '99999', uf: 'SP', email: 'ana@exemplo.com' }, { crm: '12345', uf: 'RJ', email: 'ana@exemplo.com' }, { crm: '12345', uf: 'SP', email: 'colega@exemplo.com' }, {}]) {
        respostas = [memed(404), conflito(), memed(200, { token: 'do-colega', ...outro })]
        const r = await pedir()
        expect([r.status, JSON.stringify(r.d).includes('do-colega'), h.banco.memed_tokens.length]).toEqual([409, false, 0])
      }
    })
    it('token de outra pessoa guardado antes deixa de valer', async () => {
      h.banco.memed_tokens = [{ medico_id: 'm1', memed_token: 'do-colega', external_id: 'abcdef12-3456', atualizado_em: new Date().toISOString() }]
      respostas = [memed(200, { token: 'do-colega', crm: '99999', uf: 'SP', email: 'colega@exemplo.com' })]
      expect((await pedir()).status).toBe(409)
    })
  })
  it('colega e recepção não pegam o token, e nada sai para a Memed', async () => {
    expect((await pedir('m2', 'm1')).status).toBe(403)
    expect((await pedir('rec', 'm1')).status).toBe(403)
    expect((await pedir('rec', 'rec')).status).toBe(403)
    expect(chamadas).toHaveLength(0)
  })
})
