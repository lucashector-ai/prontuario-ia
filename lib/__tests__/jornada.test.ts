/**
 * Uma história só, com a mesma pessoa: chega na recepção, é atendida, recebe receita, atestado e exames, sai e
 * fica na ficha. Rotas de verdade, em ordem, sobre o mesmo banco: cada passo lê o que o anterior gravou.
 * A clínica não usa senha, TV, totem nem triagem. A resposta da IA e o aviso da Memed são de exemplo.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const h = vi.hoisted(() => ({ banco: {} as Record<string, any[]>, pedido: '', resposta: '' }))
vi.mock('@/lib/servidor', async () => ({ supabaseServidor: (await import('./bancoCompleto')).criarBancoCompleto(h) }))
vi.mock('@/lib/supabase', async () => ({ supabase: (await import('./bancoCompleto')).criarBancoCompleto(h) }))
vi.mock('@supabase/supabase-js', async () => ({ createClient: await import('./bancoCompleto').then(m => () => m.criarBancoCompleto(h)) }))
vi.mock('@anthropic-ai/sdk', () => ({ default: class { messages = { create: async (q: any) => { h.pedido = q.messages[0].content; return { content: [{ type: 'text', text: h.resposta }] } } } } }))

import { montarDia } from '@/components/inicio/dia'
import { itensDaReceita } from '../consulta/ditos'
import { limitesDoDiaSP, hojeSP } from '../atendimento/comum'
import { documentosLiberados } from '../portal/arquivos'
import { assinarToken } from '../token'
import * as atendimento from '@/app/api/atendimento/route'
import * as avisos from '@/app/api/notificacoes-sofia/route'
import * as estruturar from '@/app/api/estruturar/route'
import * as consultas from '@/app/api/consultas/route'
import * as consulta from '@/app/api/consultas/[id]/route'
import * as prescricoes from '@/app/api/prescricoes/route'
import * as excluir from '@/app/api/prescricoes/excluir/route'
import * as atestado from '@/app/api/pdf-atestado/route'
import * as exames from '@/app/api/pdf-pedido-exames/route'
import * as arquivos from '@/app/api/pacientes/[id]/arquivos/route'

const quem = (id: string, clinica = 'cA') => ({ sub: id, tipo: 'medico' as const, clinica_id: clinica, medico_id: id })
const RECEPCAO = quem('rec'), ANA = quem('m1'), BETO = quem('m2'), OUTRA = quem('mB', 'cB')
const DONO = { sub: 'adm', tipo: 'clinica' as const, clinica_id: 'cA', medico_id: null }
const CHAT = { sub: 'at1', tipo: 'atendente' as const, clinica_id: 'cA', medico_id: null }

const pedir = async (rota: any, metodo: string, sessao: any, corpo?: any, query = '', id = '') => {
  const r: Response = await rota[metodo](new NextRequest('http://localhost/api/x' + query, {
    method: metodo, headers: { 'Content-Type': 'application/json', authorization: 'Bearer ' + await assinarToken(sessao) }, ...(corpo ? { body: JSON.stringify(corpo) } : {}),
  }), { params: { id } })
  const texto = await r.text()
  return { status: r.status, texto, d: texto.startsWith('{') ? JSON.parse(texto) : null }
}
const avisosDe = async (s: any) => (await pedir(avisos, 'GET', s, undefined, '?filtro=nao_lidas')).d.notificacoes.map((n: any) => n.tipo)
const naFila = async (s: any, query = '') => (await pedir(atendimento, 'GET', s, undefined, query || '?')).d
const meuDia = (medico: string) => montarDia(h.banco.agendamentos.filter(a => a.medico_id === medico).map(a => ({ ...a, pacientes: h.banco.pacientes.find(p => p.id === a.paciente_id) })) as any, h.banco.atendimentos.filter(a => a.medico_id === medico) as any, Date.now())

const CONVERSA = `Médico: Boa tarde, Joana. O que te traz aqui?
Paciente: Cansaço, doutora, há uns dois meses. E tomo sertralina.
Médico: Vou renovar a sua sertralina 50 miligramas, um comprimido por dia, uso contínuo.
Médico: Quero hemograma e ferritina. E começa um sulfato ferroso, a dose eu vejo depois. Vou te dar um atestado de três dias. Volta em 30 dias.`
const IA = {
  subjetivo: 'Cansaço há dois meses.', objetivo: 'Mucosas pálidas.', avaliacao: 'Suspeita de anemia.', plano: 'Renovar sertralina. Exames. Atestado de 3 dias.', cids: [{ codigo: 'D50', descricao: 'Anemia' }], alertas: [],
  medicamentos: [{ nome: 'Sertralina', dose: '50 mg', uso: '1 comprimido por dia', duracao: 'uso contínuo' }, { nome: 'Sulfato ferroso', dose: '', uso: '', duracao: '' }],
  atestado_dias: 3, exames: ['Hemograma', 'Ferritina'],
}

beforeAll(() => {
  process.env.SUPABASE_JWT_SECRET = 'segredo-de-teste-com-tamanho-suficiente-123456'
  const { ate } = limitesDoDiaSP(hojeSP())
  h.banco = {
    clinicas: [{ id: 'cA', plano: 'clinica', nome: 'Clínica A', usa_senha: false, usa_tv: false, usa_totem: false, usa_triagem: false, avisa_chamada_whatsapp: false, prontuario_compartilhado: false }, { id: 'cB', plano: 'clinica' }],
    medicos: [
      { id: 'm1', clinica_id: 'cA', nome: 'Dra. Ana Lima', crm: '12345-SP', cargo: 'medico', ativo: true }, { id: 'm2', clinica_id: 'cA', nome: 'Dr. Beto Reis', cargo: 'medico', ativo: true },
      { id: 'rec', clinica_id: 'cA', nome: 'Recepção', cargo: 'recepcionista', ativo: true }, { id: 'mB', clinica_id: 'cB', nome: 'Dra. Bia', cargo: 'medico', ativo: true },
    ],
    pacientes: [{ id: 'p1', clinica_id: 'cA', medico_id: 'm1', nome: 'Joana Prado Teste', data_nascimento: '1990-05-15', alergias: 'dipirona', medicamentos_uso: 'Sertralina 50 mg' }],
    agendamentos: [{ id: 'g1', medico_id: 'm1', paciente_id: 'p1', data_hora: ate, status: 'agendado', tipo: 'consulta' }],
  }
})

describe('a jornada, da recepção à ficha', () => {
  it('1. a recepção confirma a chegada e só a médica dela fica sabendo', async () => {
    expect((await naFila(RECEPCAO)).esperados.map((a: any) => a.id)).toEqual(['g1'])
    const r = await pedir(atendimento, 'POST', RECEPCAO, { acao: 'checkin', agendamento_id: 'g1' })
    expect(r.d.atendimento).toMatchObject({ status: 'aguardando', senha: '', medico_id: 'm1' })
    // Clicar duas vezes não repete a pessoa nem o aviso
    expect((await pedir(atendimento, 'POST', RECEPCAO, { acao: 'checkin', agendamento_id: 'g1' })).d.ja_existia).toBe(true)
    expect(h.banco.atendimentos).toHaveLength(1)
    expect(h.banco.notificacoes_medico).toMatchObject([{ tipo: 'paciente_chegou', titulo: 'Joana Prado chegou', medico_id: 'm1' }])

    expect(await avisosDe(ANA)).toEqual(['paciente_chegou'])
    for (const s of [BETO, RECEPCAO, DONO, OUTRA]) expect(await avisosDe(s)).toEqual([])
    expect((await naFila(ANA, '?medico_id=m1')).atendimentos).toHaveLength(1)
    expect((await naFila(BETO, '?medico_id=m2')).atendimentos).toHaveLength(0)
    expect((await naFila(OUTRA)).atendimentos).toHaveLength(0)
    expect(meuDia('m1')[0].situacao.texto).toBe('Na recepção')
  })

  it('2. a médica chama: a recepção é avisada, e a situação muda para todos', async () => {
    expect((await pedir(atendimento, 'POST', BETO, { acao: 'chamar', medico_id: 'm2', atendimento_id: 'atendimentos-1' })).status).toBe(409)
    await pedir(atendimento, 'POST', ANA, { acao: 'chamar', medico_id: 'm1' })
    expect(await avisosDe(ANA)).toEqual([])
    expect(await avisosDe(RECEPCAO)).toEqual(['paciente_chamado'])
    expect((await naFila(RECEPCAO)).atendimentos[0].status).toBe('chamado')

    await pedir(atendimento, 'POST', ANA, { acao: 'mudar', id: 'atendimentos-1', para: 'iniciar' })
    expect(await avisosDe(RECEPCAO)).toEqual([])
    expect((await naFila(RECEPCAO)).atendimentos[0].status).toBe('em_atendimento')
    expect(meuDia('m1')[0].situacao.texto).toBe('Em consulta')
  })

  it('3. na consulta, alergia e remédio em uso estão à vista', async () => {
    const { paciente } = (await pedir(atendimento, 'GET', ANA, undefined, '?ficha=p1&agendamento_id=g1')).d
    expect(paciente).toMatchObject({ alergias: 'dipirona', medicamentos_uso: 'Sertralina 50 mg' })
    expect((await pedir(atendimento, 'GET', OUTRA, undefined, '?ficha=p1')).status).toBe(403)
  })

  let prontuario: any
  it('4. a conversa vira rascunho, e só a médica assina', async () => {
    h.resposta = JSON.stringify(IA)
    prontuario = (await pedir(estruturar, 'POST', ANA, { transcricao: CONVERSA, origem: 'gravado' })).d.prontuario
    expect(h.pedido).toContain('Volta em 30 dias.')
    expect(prontuario.receita).toBe('Sertralina 50 mg: 1 comprimido por dia, uso contínuo\nSulfato ferroso: (confira: não foi dito dose, uso, duração)')
    expect(prontuario.ditos).toEqual({ atestado_dias: 3, exames: ['Hemograma', 'Ferritina'] })
    expect(h.banco.prescricoes || []).toHaveLength(0)
    expect(h.banco.documentos_paciente || []).toHaveLength(0)

    const { d } = await pedir(consultas, 'POST', ANA, { ...prontuario, medico_id: 'm1', paciente_id: 'p1', transcricao: CONVERSA, assinatura: 'assinado' })
    expect(h.banco.consultas[0]).toMatchObject({ id: d.id, assinatura: 'rascunho', receita: prontuario.receita })
    expect(h.banco.consultas[0]).not.toHaveProperty('ditos')
    for (const s of [BETO, RECEPCAO, DONO]) expect((await pedir(consulta, 'PATCH', s, { assinar: true }, '', d.id)).status).toBe(403)
    expect(h.banco.consultas[0].assinatura).toBe('rascunho')
    const revista = 'Sertralina 50 mg: 1 comprimido por dia, uso contínuo'
    expect((await pedir(consulta, 'PATCH', ANA, { receita: revista, assinar: true }, '', d.id)).status).toBe(200)
    expect(h.banco.consultas[0]).toMatchObject({ assinatura: 'assinado', assinado_por: 'm1', receita: revista })
    expect((await pedir(consulta, 'PATCH', ANA, { plano: 'outro' }, '', d.id)).status).toBe(409)
    expect(itensDaReceita(revista)).toEqual([{ nome: 'Sertralina 50 mg', posologia: '1 comprimido por dia, uso contínuo' }])
  })

  it('5. receita, atestado e exames: só a médica emite, e tudo fica guardado', async () => {
    const dados_memed = { prescricao: { id: 77, prescriptionUuid: 'uuid-77', medicamentos: [{ nome: 'Sertralina 50 mg' }], paciente: { external_id: 'p1' } } }
    const receita = { paciente_id: 'p1', medico_id: 'm1', clinica_id: 'cA', dados_memed }
    for (const s of [RECEPCAO, BETO, CHAT, OUTRA]) {
      expect((await pedir(prescricoes, 'POST', s, receita)).status).toBe(403)
      expect((await pedir(atestado, 'POST', s, { paciente_id: 'p1', medico_id: 'm1', dias: 3 })).texto).not.toContain('Dra. Ana Lima')
    }
    for (const s of [RECEPCAO, CHAT]) {
      expect((await pedir(atestado, 'POST', s, { paciente_id: 'p1', medico_id: 'm1', dias: 3 })).status).toBe(403)
      expect((await pedir(exames, 'POST', s, { paciente_id: 'p1', medico_id: 'm1', exames: 'Hemograma' })).status).toBe(403)
    }
    h.banco.documentos_paciente = []   // Dr. Beto pode fazer um atestado no nome dele; não faz parte desta história

    expect((await pedir(prescricoes, 'POST', ANA, receita)).status).toBe(200)
    expect((await pedir(prescricoes, 'POST', ANA, receita)).status).toBe(200)   // reimpressão
    expect(h.banco.prescricoes).toHaveLength(1)

    const papel = await pedir(atestado, 'POST', ANA, { paciente_id: 'p1', medico_id: 'm1', dias: prontuario.ditos.atestado_dias, liberar_portal: true })
    expect(papel.texto).toContain('3 (três) dias')
    expect(papel.texto).toContain('Dra. Ana Lima')
    expect((await pedir(exames, 'POST', ANA, { paciente_id: 'p1', medico_id: 'm1', exames: prontuario.ditos.exames.join('\n'), liberar_portal: false })).texto).toContain('Ferritina')
    expect(h.banco.documentos_paciente.map(d => [d.tipo, d.liberado_portal])).toEqual([['atestado', true], ['pedido_exames', false]])
    expect((await documentosLiberados('p1')).map(d => d.tipo)).toEqual(['atestado'])
  })

  it('6. a médica encerra: agenda concluída, e a recepção recebe a saída com o retorno', async () => {
    await pedir(atendimento, 'POST', ANA, { acao: 'mudar', id: 'atendimentos-1', para: 'finalizar', retorno: { dias: 30, motivo: 'ver exames' }, saida: { itens: ['exames', 'atestado'], obs: 'Marcar de manhã' } })
    expect(h.banco.agendamentos[0].status).toBe('realizado')
    expect(await avisosDe(RECEPCAO)).toEqual(['saida_recepcao'])
    expect(await avisosDe(ANA)).toEqual([])
    const { saidas } = await naFila(RECEPCAO)
    expect(saidas[0]).toMatchObject({ saida_itens: ['retorno', 'exames', 'atestado'], saida_obs: 'Marcar de manhã', retorno: { status: 'pendente', motivo: 'ver exames' } })

    // A recepção marca o retorno: a saída mostra que já está na agenda, e some quando é resolvida
    h.banco.agendamentos.push({ id: 'g2', medico_id: 'm1', paciente_id: 'p1', data_hora: new Date(Date.now() + 30 * 864e5).toISOString(), status: 'agendado', criado_em: new Date(Date.now() + 6e4).toISOString() })
    expect((await naFila(RECEPCAO)).saidas[0].retorno).toMatchObject({ status: 'agendado', agendamento_id: 'g2' })
    await pedir(atendimento, 'POST', RECEPCAO, { acao: 'resolver_saida', id: 'atendimentos-1' })
    expect((await naFila(RECEPCAO)).saidas).toHaveLength(0)
    expect(await avisosDe(RECEPCAO)).toEqual([])
  })

  it('7. a ficha mostra tudo a quem atendeu, e só o permitido aos outros', async () => {
    const ficha = async (s: any) => (await pedir(atendimento, 'GET', s, undefined, '?ficha360=p1')).d
    const receitas = async (s: any) => (await pedir(prescricoes, 'GET', s, undefined, '?paciente_id=p1')).d.prescricoes.length
    const dela = await ficha(ANA)
    expect(dela.consultas[0]).toMatchObject({ avaliacao: 'Suspeita de anemia.', medico: 'Dra. Ana Lima' })
    expect(dela.retornos[0]).toMatchObject({ status: 'agendado', agendamento_id: 'g2' })
    expect(dela.resumo).toMatchObject({ consultas: 1, proximo: { id: 'g2' } })
    expect(await receitas(ANA)).toBe(1)
    expect((await pedir(arquivos, 'GET', ANA, undefined, '', 'p1')).d.documentos.map((d: any) => d.tipo).sort()).toEqual(['atestado', 'pedido_exames'])

    for (const s of [BETO, RECEPCAO]) {
      expect((await ficha(s)).consultas[0]).toMatchObject({ restrita: true, avaliacao: null, plano: null, subjetivo: null })
      expect(await receitas(s)).toBe(0)
    }
    expect((await pedir(atendimento, 'GET', OUTRA, undefined, '?ficha360=p1')).status).toBe(403)
    expect(await receitas(OUTRA)).toBe(0)
    h.banco.clinicas[0].prontuario_compartilhado = true
    expect((await ficha(BETO)).consultas[0].avaliacao).toBe('Suspeita de anemia.')
    expect(await receitas(BETO)).toBe(1)
    expect(await receitas(RECEPCAO)).toBe(0)
  })

  it('8. receita excluída na Memed sai da ficha, e só quem receitou exclui', async () => {
    for (const s of [RECEPCAO, BETO, OUTRA, CHAT]) expect((await pedir(excluir, 'POST', s, { prescricao_id_numerico: '77' })).status).toBe(403)
    expect((await pedir(excluir, 'POST', ANA, { prescricao_id_numerico: '77' })).d.atualizadas).toBe(1)
    expect((await pedir(prescricoes, 'GET', ANA, undefined, '?paciente_id=p1')).d.prescricoes).toHaveLength(0)
  })

  it('o que ainda NÃO acontece: remédio novo não entra sozinho no cadastro', () => {
    expect(h.banco.pacientes[0].medicamentos_uso).toBe('Sertralina 50 mg')
  })
})
