/** Senha, TV, totem, triagem e avisos são opcionais: sem nada ligado, a recepção confirma e o médico chama. */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const h = vi.hoisted(() => ({ banco: {} as Record<string, any[]> }))
vi.mock('@/lib/servidor', async () => ({ supabaseServidor: (await import('./bancoFalso')).criarBancoFalso(h) }))
vi.mock('@supabase/supabase-js', async () => ({ createClient: await import('./bancoFalso').then(m => () => m.criarBancoFalso(h)) }))

import { assinarToken } from '../token'
import { SEM_PECAS, comPeca, fraseChamada, hojeSP } from '../atendimento/comum'
import { chamar, dadosDoPainel, fazerCheckin, filaDoDia, mudarAtendimento, pecasDaClinica, registrarTriagem, setoresDaClinica } from '../atendimento/servidor'
import { chamadaResolvida } from '../notificacoes'
import * as config from '@/app/api/atendimento/config/route'
import * as agendaConfig from '@/app/api/agenda-publica/config/route'

const DONO = { sub: 'adm', tipo: 'clinica' as const, clinica_id: 'cA', medico_id: null }
const MEDICO = { sub: 'm1', tipo: 'medico' as const, clinica_id: 'cA', medico_id: 'm1' }
const ctx = { clinica: 'cA', usuario: 'adm', medicoId: null, tipo: 'clinica' as const }
const req = async (quem: any, corpo: any) => new NextRequest('http://localhost/api/x', {
  method: 'PATCH', headers: { 'Content-Type': 'application/json', authorization: 'Bearer ' + await assinarToken(quem) }, body: JSON.stringify(corpo),
})
const DESLIGADA = { usa_senha: false, usa_tv: false, usa_totem: false, usa_triagem: false, avisa_chamada_whatsapp: false }
const TOKEN = 'a'.repeat(32)

beforeAll(() => { process.env.SUPABASE_JWT_SECRET = 'segredo-de-teste-com-tamanho-suficiente-123456' })
beforeEach(() => {
  h.banco = {
    clinicas: [{ id: 'cA', plano: 'clinica', nome: 'A', ...DESLIGADA }],
    clinica_admins: [{ id: 'adm', clinica_id: 'cA', ativo: true }],
    medicos: [{ id: 'm1', clinica_id: 'cA', nome: 'Dra. Ana', cargo: 'medico', ativo: true }, { id: 'm2', clinica_id: 'cA', nome: 'Dr. Beto', cargo: 'medico', ativo: true }, { id: 'mB', clinica_id: 'cB', nome: 'Outro', cargo: 'medico', ativo: true }],
    pacientes: [{ id: 'p1', nome: 'Maria Silva Souza' }], setores: [], consultorios: [], chamadas_painel: [], notificacoes_medico: [], agendamentos: [],
    atendimentos: [{ id: 'a1', clinica_id: 'cA', medico_id: 'm1', paciente_id: 'p1', dia: hojeSP(), senha: 'A001', status: 'aguardando', chamadas: 0, prioridade: 'normal', paciente: { id: 'p1', nome: 'Maria Silva Souza', telefone: null } }],
  }
})

describe('o que cada peça puxa', () => {
  it('totem liga a senha, e sem senha o totem sai', () => {
    expect(comPeca(SEM_PECAS, 'totem', true)).toMatchObject({ totem: true, senha: true, tv: false })
    expect(comPeca({ ...SEM_PECAS, senha: true, totem: true }, 'senha', false)).toMatchObject({ senha: false, totem: false })
  })
  it('a TV fala só o nome quando não há senha', () => {
    expect(fraseChamada({ senha: '', nome_exibicao: 'Maria Silva', local: 'Consultório 3' })).toBe('Maria. Consultório 3.')
  })
  it('sem a migration, quem tem sala de espera continua com tudo', async () => {
    h.banco.clinicas = [{ id: 'cA' }]
    expect(await pecasDaClinica('cA')).toEqual(SEM_PECAS)
    h.banco.setores = [{ id: 's1', clinica_id: 'cA', ativo: true, usa_triagem: false, totem_ativo: true }]
    expect(await pecasDaClinica('cA')).toEqual({ senha: true, tv: true, totem: true, triagem: false, avisos: true })
  })
})

describe('sem TV e sem senha', () => {
  it('a chamada vira aviso para a recepção e não vai para TV nenhuma', async () => {
    await chamar(ctx, { medicoId: 'm1', consultorioId: null, atendimentoId: 'a1' })
    expect(h.banco.chamadas_painel).toHaveLength(0)
    expect(h.banco.notificacoes_medico[0]).toMatchObject({ tipo: 'paciente_chamado', titulo: 'Chamar Maria Silva', descricao: 'Dra. Ana está esperando.' })
  })
  it('o aviso some quando o paciente entra', async () => {
    await chamar(ctx, { medicoId: 'm1', consultorioId: null, atendimentoId: 'a1' })
    await mudarAtendimento(ctx, 'a1', 'iniciar')
    expect(h.banco.notificacoes_medico[0].lida).toBe(true)
  })
  it('e some também quando a triagem termina', async () => {
    h.banco.atendimentos[0].status = 'em_triagem'
    h.banco.triagens = []
    const aviso = { medico_id: 'm1', tipo: 'paciente_chamado', lida: false }
    h.banco.notificacoes_medico = [{ id: 'n1', paciente_id: 'p1', ...aviso }, { id: 'n2', paciente_id: 'p2', ...aviso }]
    await registrarTriagem(ctx, 'a1', { risco: 'verde' })
    expect(h.banco.notificacoes_medico.map(n => n.lida)).toEqual([true, false])   // o de outro paciente fica
  })
  it('o cartão na tela sai quando o aviso foi resolvido, e fica quando não dá para saber', () => {
    const pg = (ids: string[], temMais = false) => ({ itens: ids.map(id => ({ id }) as any), naoLidas: ids.length, temMais, cursor: ids.length ? '2026-12-24T10:00:00Z' : null })
    expect(chamadaResolvida('n1', '2026-12-24T11:00:00Z', pg(['n1']))).toBe(false)
    expect(chamadaResolvida('n1', '2026-12-24T11:00:00Z', pg([]))).toBe(true)
    expect(chamadaResolvida('n1', '2026-12-24T11:00:00Z', pg(['n2'], true))).toBe(true)
    expect(chamadaResolvida('n1', '2026-12-24T09:00:00Z', pg(['n2'], true))).toBe(false)
  })
  it('médico sem clínica escolhe na sala de espera, não nos interruptores da clínica', async () => {
    expect((await setoresDaClinica(ctx)).pecas_da_sala).toBe(false)
    expect((await setoresDaClinica({ clinica: 'm9', usuario: 'm9', medicoId: 'm9', tipo: 'medico' })).pecas_da_sala).toBe(true)
  })
  it('a senha não aparece na fila, e o link da TV não abre', async () => {
    expect((await filaDoDia(ctx, {})).atendimentos[0].senha).toBe('')
    h.banco.clinicas[0].usa_senha = true
    expect((await filaDoDia(ctx, {})).atendimentos[0].senha).toBe('A001')
    h.banco.setores = [{ id: 's1', clinica_id: 'cA', ativo: true, painel_token: TOKEN }]
    expect(await dadosDoPainel(TOKEN)).toBeNull()
  })
  it('TV ligada mas sem sala de espera: a recepção é avisada mesmo assim', async () => {
    h.banco.clinicas[0].usa_tv = true
    await chamar(ctx, { medicoId: 'm1', consultorioId: null, atendimentoId: 'a1' })
    expect(h.banco.notificacoes_medico).toHaveLength(1)
  })
  it('com TV e sala, a chamada vai para a TV e a recepção não é incomodada', async () => {
    h.banco.clinicas[0].usa_tv = true
    h.banco.setores = [{ id: 's1', clinica_id: 'cA', ativo: true, painel_exibicao: 'senha' }]
    h.banco.atendimentos[0].setor_id = 's1'
    await chamar(ctx, { medicoId: 'm1', consultorioId: null, atendimentoId: 'a1' })
    expect(h.banco.chamadas_painel[0]).toMatchObject({ setor_id: 's1', nome_exibicao: 'Maria Silva' })   // sem senha, a TV precisa do nome
    expect(h.banco.notificacoes_medico).toHaveLength(0)
  })
})

describe('chegada tirada da fila', () => {
  it('confirmar de novo reabre a chegada em vez de devolver a cancelada', async () => {
    Object.assign(h.banco.atendimentos[0], { agendamento_id: 'g1', status: 'cancelado', chamadas: 2 })
    h.banco.agendamentos = [{ id: 'g1', medico_id: 'm1', paciente_id: 'p1', data_hora: new Date().toISOString(), status: 'confirmado' }]
    const r = await fazerCheckin(ctx, { agendamentoId: 'g1' })
    expect(r.jaExistia).toBe(false)
    expect(r.atendimento).toMatchObject({ id: 'a1', status: 'aguardando', chamadas: 0 })
  })
})

describe('chegada de consulta remarcada', () => {
  it('entra na fila de hoje, com o médico e a senha de agora', async () => {
    Object.assign(h.banco.atendimentos[0], { status: 'cancelado', agendamento_id: 'ag8', dia: '2026-01-05' })
    const quando = new Date().toISOString()
    h.banco.atendimentos[0].setor_id = 's1'
    h.banco.setores = [{ id: 's2', clinica_id: 'cA', ativo: true }]
    h.banco.consultorios = [{ id: 'c2', clinica_id: 'cA', setor_id: 's2' }]
    h.banco.medicos[1].consultorio_id = 'c2'
    h.banco.agendamentos = [{ id: 'ag8', medico_id: 'm2', paciente_id: 'p1', data_hora: quando, status: 'confirmado' }]
    await fazerCheckin(ctx, { agendamentoId: 'ag8' })
    expect(h.banco.atendimentos[0]).toMatchObject({ dia: hojeSP(), medico_id: 'm2', setor_id: 's2', horario_previsto: quando, status: 'aguardando' })
    expect(h.banco.atendimentos[0].senha).not.toBe('A001')
  })
})

describe('chegada de consulta que trocou de médico no mesmo dia', () => {
  it('vai para a fila do médico novo, com a mesma senha', async () => {
    Object.assign(h.banco.atendimentos[0], { status: 'cancelado', agendamento_id: 'ag7' })
    h.banco.agendamentos = [{ id: 'ag7', medico_id: 'm2', paciente_id: 'p1', data_hora: new Date().toISOString(), status: 'confirmado' }]
    await fazerCheckin(ctx, { agendamentoId: 'ag7' })
    expect(h.banco.atendimentos[0]).toMatchObject({ medico_id: 'm2', senha: 'A001', dia: hojeSP() })
    expect(h.banco.notificacoes_medico.map(n => n.medico_id)).toEqual(['m2'])
  })
})

describe('chegada de consulta cancelada', () => {
  it('não volta para a fila', async () => {
    Object.assign(h.banco.atendimentos[0], { status: 'cancelado', agendamento_id: 'ag9' })
    h.banco.agendamentos = [{ id: 'ag9', medico_id: 'm1', paciente_id: 'p1', data_hora: new Date().toISOString(), status: 'cancelado' }]
    await expect(fazerCheckin(ctx, { agendamentoId: 'ag9' })).rejects.toThrow('cancelado')
    expect(h.banco.atendimentos[0].status).toBe('cancelado')
  })
})

describe('ligar e desligar', () => {
  it('quem administra liga; triagem na clínica liga também nas salas', async () => {
    h.banco.setores = [{ id: 's1', clinica_id: 'cA', ativo: true, usa_triagem: false }]
    const r = await config.PATCH(await req(DONO, { tipo: 'pecas', peca: 'triagem', liga: true }))
    expect(r.status).toBe(200)
    expect((await r.json()).item).toMatchObject({ triagem: true, tv: false })
    expect(h.banco.setores[0].usa_triagem).toBe(true)
  })
  it('ligar outra peça não religa a triagem desligada nas salas', async () => {
    h.banco.clinicas[0].usa_triagem = true
    h.banco.setores = [{ id: 's1', clinica_id: 'cA', ativo: true, usa_triagem: false }]
    expect((await config.PATCH(await req(DONO, { tipo: 'pecas', peca: 'tv', liga: true }))).status).toBe(200)
    expect(h.banco.setores[0].usa_triagem).toBe(false)
  })
  it('médico comum não muda, e o plano sem fila não liga (mas desliga)', async () => {
    expect((await config.PATCH(await req(MEDICO, { tipo: 'pecas', peca: 'tv', liga: true }))).status).toBe(403)
    Object.assign(h.banco.clinicas[0], { plano: 'gratis', usa_tv: true })
    expect((await config.PATCH(await req(DONO, { tipo: 'pecas', peca: 'senha', liga: true }))).status).toBe(402)
    expect((await config.PATCH(await req(DONO, { tipo: 'pecas', peca: 'tv', liga: false }))).status).toBe(200)
    expect(h.banco.clinicas[0]).toMatchObject({ usa_tv: false, usa_senha: false })
  })
})

describe('agenda online pelo servidor', () => {
  const corpo = (medico_id: string) => ({ medico_id, slug_publico: 'dr-beto', agenda_publica_ativa: true, agenda_publica_config: { intervalo_almoco: null }, cargo: 'admin' })
  it('cada um muda a própria; a de outra pessoa, só quem administra a mesma clínica', async () => {
    expect((await agendaConfig.PATCH(await req(MEDICO, corpo('m1')))).status).toBe(200)
    expect((await agendaConfig.PATCH(await req(MEDICO, corpo('m2')))).status).toBe(403)
    expect((await agendaConfig.PATCH(await req(DONO, corpo('m2')))).status).toBe(200)
    expect((await agendaConfig.PATCH(await req(DONO, corpo('mB')))).status).toBe(403)
    expect(h.banco.medicos[1]).toMatchObject({ slug_publico: 'dr-beto', agenda_publica_ativa: true, cargo: 'medico', agenda_publica_config: { intervalo_almoco: null } })   // sem almoço continua sem almoço
  })
})
