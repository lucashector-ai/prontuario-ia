/** Início de quem administra: contas certas, e só a clínica da sessão. */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const h = vi.hoisted(() => ({ banco: {} as Record<string, any[]> }))
vi.mock('@/lib/servidor', async () => ({ supabaseServidor: (await import('./bancoFalso')).criarBancoFalso(h) }))

import { assinarToken } from '../token'
import { janelasDoMes, mesSP, porProfissional } from '../visao-clinica'
import { montarDia } from '@/components/inicio/dia'
import { GET } from '@/app/api/visao-clinica/route'

const req = async (quem: any) => new NextRequest('http://localhost/api/visao-clinica', { headers: quem ? { authorization: 'Bearer ' + await assinarToken(quem) } : {} })
const DONO = { sub: 'adm', tipo: 'clinica' as const, clinica_id: 'cA', medico_id: null }

beforeAll(() => { process.env.SUPABASE_JWT_SECRET = 'segredo-de-teste-com-tamanho-suficiente-123456' })
beforeEach(() => {
  h.banco = {
    clinicas: [{ id: 'cA', plano: 'clinica' }, { id: 'cB', plano: 'pro' }],
    medicos: [
      { id: 'm1', clinica_id: 'cA', nome: 'Ana', cargo: 'medico', ativo: true }, { id: 'g1', clinica_id: 'cA', nome: 'Gil', cargo: 'admin', ativo: true },
      { id: 'r1', clinica_id: 'cA', nome: 'Rita', cargo: 'recepcionista', ativo: true }, { id: 'mB', clinica_id: 'cB', nome: 'Bia', cargo: 'medico', ativo: true },
    ],
    agendamentos: [
      { id: 'a1', medico_id: 'm1', status: 'agendado', data_hora: '2026-12-24T12:00:00Z' },
      { id: 'b1', medico_id: 'mB', status: 'agendado', data_hora: '2026-12-24T12:00:00Z' }, { id: 'b2', medico_id: 'mB', status: 'realizado', data_hora: '2026-12-02T12:00:00Z' },
    ],
    consultas: [{ id: 'c1', medico_id: 'm1', assinatura: 'rascunho', queixa: 'segredo' }, { id: 'c2', medico_id: 'mB', assinatura: 'rascunho' }],
    retornos: [{ id: 't1', medico_id: 'mB', status: 'pendente' }], guias_tiss: [{ id: 'g', medico_id: 'm1', status: 'glosada' }], agenda_publica_solicitacoes: [],
    pacientes: [{ id: 'p1', clinica_id: 'cA' }, { id: 'p2', clinica_id: 'cB' }], atendimentos: [{ id: 'x', clinica_id: 'cB', saida_status: 'pendente' }],
    estoque_itens: [{ id: 'i1', clinica_chave: 'cA', nome: 'Luva', estoque_minimo: 10, ativo: true }], estoque_lotes: [], estoque_movimentos: [], creditos_uso: [], creditos_pacotes: [],
  }
})

describe('GET /api/visao-clinica', () => {
  it('só quem administra abre', async () => {
    expect((await GET(await req(null))).status).toBe(401)
    expect((await GET(await req({ sub: 'm1', tipo: 'medico', clinica_id: 'cA', medico_id: 'm1' }))).status).toBe(403)
    expect((await GET(await req({ sub: 'r1', tipo: 'medico', clinica_id: 'cA', medico_id: 'r1' }))).status).toBe(403)
    expect((await GET(await req({ sub: 'g1', tipo: 'medico', clinica_id: 'cA', medico_id: 'g1' }))).status).toBe(200)
  })
  it('conta só a própria clínica e não leva conteúdo de prontuário', async () => {
    const r = await GET(await req(DONO)), j = await r.json()
    expect(j.profissionais.map((x: any) => x.id)).toEqual(['m1', 'g1'])      // recepção não atende
    expect(j.hoje.map((x: any) => x.id)).toEqual(['a1'])
    expect(j.pendencias).toMatchObject({ assinar: 1, retornos: 0, guias: 1, saidas: 0, estoqueBaixo: 1 })
    expect(j.mes.atual).toMatchObject({ realizados: 0, novos: 1 })
    expect(JSON.stringify(j)).not.toContain('segredo')
  })
  it('o que o plano não tem não aparece como pendência', async () => {
    h.banco.clinicas[0].plano = 'gratis'
    expect((await (await GET(await req(DONO))).json()).pendencias).toMatchObject({ saidas: null, guias: null })
  })
})

describe('contas', () => {
  it('meses viram o ano e o mês corrente compara com o mesmo pedaço do anterior', () => {
    expect(mesSP('2027-01-15', -1).mes).toBe('2026-12')
    expect(mesSP('2026-12-15', 1).mes).toBe('2027-01')
    const j = janelasDoMes('2026-12-10', new Date('2026-12-10T15:00:00-03:00'))
    expect(j.antes.de.toISOString()).toBe('2026-11-01T03:00:00.000Z')
    expect(j.antes.ate.toISOString()).toBe('2026-11-10T18:00:00.000Z')
    // 31 de março não invade março ao comparar com fevereiro
    expect(janelasDoMes('2027-03-31', new Date('2027-03-31T15:00:00-03:00')).antes.ate.toISOString()).toBe('2027-03-01T03:00:00.000Z')
  })
  it('o dia de cada profissional: quem espera, atendidos, faltas e o próximo', () => {
    const agora = new Date('2026-12-24T14:00:00Z').getTime()
    const ag = (id: string, hora: string, status = 'confirmado') => ({ id, data_hora: `2026-12-24T${hora}:00Z`, tipo: null, status, motivo: null, meet_link: null, medico_id: 'm1' })
    const linhas = montarDia([ag('1', '12:00', 'realizado'), ag('2', '12:30', 'faltou'), ag('3', '13:55'), ag('4', '15:00'), ag('5', '16:00', 'cancelado')],
      [{ id: 'x', medico_id: 'm1', agendamento_id: '3', status: 'aguardando', chegada_em: '2026-12-24T13:50:00Z' } as any], agora)
    const profs = [{ id: 'm2', nome: 'Beto', especialidade: null, foto_url: null }, { id: 'm1', nome: 'Carla', especialidade: null, foto_url: null }]
    const [a, b] = porProfissional(profs, linhas, true)
    expect(a).toMatchObject({ id: 'm1', atendidos: 1, faltas: 1, total: 4, proximo: '2026-12-24T15:00:00Z', agora: { texto: '1 na espera' } })
    expect(b).toMatchObject({ id: 'm2', total: 0, agora: { texto: 'Sem agenda hoje' } })
    expect(porProfissional(profs, linhas, false)[0].agora).toBeNull()
  })
})
