/** Portal fictício, só em /p/demo?demo=1. Nada é lido nem gravado no banco. */
import { MEDICO_DEMO, CLINICA_DEMO } from '@/lib/demo'
import type { Portal } from './tipos'

const em = (dias: number, h = 10) => { const d = new Date(Date.now() + dias * 864e5); d.setHours(h, 0, 0, 0); return d.toISOString() }

const daquiAPouco = () => { const d = new Date(Date.now() + 36e5); d.setMinutes(0, 0, 0); return d.toISOString() }

export const portalDemo = (): Portal => ({
  clinica: { nome: CLINICA_DEMO.nome, logo_url: null, telefone: '(11) 90000-0000', endereco: 'Rua das Acácias, 120, São Paulo' },
  paciente: { primeiro_nome: 'Ana' },
  proxima: { id: 'demo', data_hora: daquiAPouco(), duracao: 30, tipo: 'consulta', confirmada: false, remarcar_pedido: false, medico: MEDICO_DEMO.nome, especialidade: MEDICO_DEMO.especialidade, teleconsulta: null, pode_checkin: true, checkin: null },
  formularios: [{ nome: 'Anamnese de primeira consulta', url: '/formulario/clinica-bem-viver/demo?demo=1' }],
  retorno: { data_prevista: em(90).slice(0, 10), motivo: null },
  documentos: [{ id: 'demo-doc', tipo: 'receita', titulo: 'Receita', criado_em: em(-30) }],
  anexos: [{ id: 'demo-anexo', nome_arquivo: 'hemograma.pdf', criado_em: em(-1) }],
  orcamentos: [{ id: 'demo-orc', numero: 12, status: 'visto', validade: em(10).slice(0, 10), total: 720, desconto: 80, condicoes: ['À vista no Pix', '3x no cartão'], condicao_escolhida: null, observacoes: null, respondido_em: null, aceito_por: null, itens: [{ descricao: 'Aplicação de infiltração', quantidade: 2, valor_unitario: 400 }] }],
})
