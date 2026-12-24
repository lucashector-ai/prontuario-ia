import {
  Building2, Calendar, CalendarCheck, ChartColumn, ClipboardList, Clock, ConciergeBell, FileBadge, FileSpreadsheet, FileText,
  FlaskConical, Globe, IdCard, ListOrdered, Lock, MessageCircle, Monitor, Package, Pill, ArchiveRestore, Send, ShieldCheck,
  Sparkles, UserCheck, UserRoundCheck, Users, Video, type Icone,
} from '@/components/icones'
import { PLANOS_PAGOS, PLANO_GRATIS } from '@/lib/planos'

/* Textos do site. Só entra aqui o que o produto faz hoje; preços vêm de lib/planos.ts. */

export const WHATSAPP = 'https://wa.me/5511912570058'
export const TELEFONE = '+55 11 91257 0058'
export const EMAIL = 'contato@clinical360.app'
export const EMAIL_PRIVACIDADE = 'privacidade@clinical360.app'

export type Item = { icone: Icone; titulo: string; texto?: string }

export const MENU = [
  ['Como funciona', '#jornada'], ['Recursos', '#modulos'], ['Para quem', '#perfis'],
  ['Segurança', '#seguranca'], ['Planos', '#planos'], ['Dúvidas', '#duvidas'],
] as const

export const INTEGRACOES: Item[] = [
  { icone: Pill, titulo: 'Memed', texto: 'Receita digital' },
  { icone: MessageCircle, titulo: 'WhatsApp', texto: 'Sofia responde' },
  { icone: FileBadge, titulo: 'ICP-Brasil', texto: 'Receita com validade legal' },
  { icone: FileText, titulo: 'TISS', texto: 'Convênios' },
  { icone: FileSpreadsheet, titulo: 'Planilhas', texto: 'Importe seus pacientes' },
]

export type Etapa = { quando: string; titulo: string; texto: string; foto: string; alt: string; proporcao: string; itens: Item[] }
export const ANTES: Etapa[] = [
  {
    quando: 'Antes da consulta', titulo: 'A Sofia marca, confirma e remarca',
    texto: 'Ela responde no WhatsApp da clínica a qualquer hora, oferece os horários livres e avisa o paciente um dia antes.',
    foto: '/site/sofia-whatsapp.jpg', alt: 'Celular com a Sofia marcando uma consulta pelo WhatsApp', proporcao: '16 / 14',
    itens: [
      { icone: Clock, titulo: 'Atendimento dia e noite' },
      { icone: CalendarCheck, titulo: 'Horário gravado direto na agenda' },
      { icone: UserCheck, titulo: 'A recepção assume a conversa quando quiser' },
    ],
  },
  {
    quando: 'Na chegada', titulo: 'Check-in no totem, chamada na TV',
    texto: 'O paciente se identifica sozinho, entra na fila de triagem e vê o próprio nome na tela quando chega a vez.',
    foto: '/site/recepcao-totem-tv.jpg', alt: 'Recepção com totem de check-in e TV de chamada', proporcao: '16 / 12',
    itens: [
      { icone: IdCard, titulo: 'Check-in pelo CPF' },
      { icone: ListOrdered, titulo: 'Fila por prioridade e por sala' },
      { icone: Monitor, titulo: 'Painel de chamada para a sala de espera' },
    ],
  },
]
export const DEPOIS: Etapa[] = [
  {
    quando: 'Na hora de prescrever', titulo: 'Receita assinada sem sair do prontuário',
    texto: 'A Memed abre dentro da consulta, já com os dados do paciente. Você prescreve, assina e envia.',
    foto: '/site/receita-digital.jpg', alt: 'Tablet com uma receita digital ao lado de um estetoscópio', proporcao: '16 / 14',
    itens: [
      { icone: ShieldCheck, titulo: 'Validade legal com ICP-Brasil' },
      { icone: UserRoundCheck, titulo: 'Dados do paciente já preenchidos' },
      { icone: Send, titulo: 'Envio direto para o paciente' },
    ],
  },
  {
    quando: 'No fechamento', titulo: 'A clínica inteira em números',
    texto: 'Acompanhe consultas, faltas, retornos e guias por profissional, sem montar planilha.',
    foto: '/site/painel-gestao.jpg', alt: 'Notebook com o painel de relatórios da clínica', proporcao: '16 / 14',
    itens: [
      { icone: ChartColumn, titulo: 'Produtividade por profissional' },
      { icone: FileText, titulo: 'Guias TISS e recurso de glosa' },
      { icone: Building2, titulo: 'Números de cada unidade' },
    ],
  },
]

export const MODULOS: { titulo: string; texto: string; itens: Required<Item>[] }[] = [
  {
    titulo: 'Para receber', texto: 'A equipe acolhe, o sistema organiza.',
    itens: [
      { icone: Calendar, titulo: 'Agenda da clínica', texto: 'Profissionais e salas na mesma visão, com bloqueio de horário.' },
      { icone: Globe, titulo: 'Agendamento online', texto: 'O paciente pede o horário por um link da clínica ou pelo WhatsApp.' },
      { icone: ConciergeBell, titulo: 'Fila e triagem', texto: 'Ordem de chegada, prioridade e tempo de espera em um painel.' },
      { icone: ClipboardList, titulo: 'Formulários e documentos', texto: 'O paciente responde pelo celular antes de chegar.' },
    ],
  },
  {
    titulo: 'Para atender', texto: 'Da conversa à receita, sem trocar de tela.',
    itens: [
      { icone: Sparkles, titulo: 'Assistente clínico', texto: 'Tire dúvidas clínicas sem sair do sistema.' },
      { icone: Video, titulo: 'Teleconsulta', texto: 'O paciente entra por um link, sem instalar aplicativo.' },
      { icone: Pill, titulo: 'Receita Memed', texto: 'Receita, atestado e pedido de exame no mesmo lugar.' },
      { icone: FlaskConical, titulo: 'Análise de exames', texto: 'Envie PDF ou imagem e receba uma leitura inicial para revisar.' },
    ],
  },
  {
    titulo: 'Para administrar', texto: 'O que andou, o que falta e o que melhorar.',
    itens: [
      { icone: FileText, titulo: 'Convênios TISS', texto: 'Guias, lotes e recurso de glosa no mesmo fluxo.' },
      { icone: ChartColumn, titulo: 'Relatórios', texto: 'Consultas, faltas e produtividade por profissional.' },
      { icone: Building2, titulo: 'Várias unidades', texto: 'Uma conta, várias clínicas, com a equipe de cada uma.' },
      { icone: Package, titulo: 'Estoque', texto: 'Insumos com lote, validade e baixa automática.' },
    ],
  },
]

export const COMPARACAO: [string, string, string][] = [
  ['Marcar e confirmar', 'Telefone, planilha e mensagem manual', 'Sofia responde no WhatsApp e grava na agenda'],
  ['Receber o paciente', 'Lista no balcão e chamada em voz alta', 'Totem, triagem e chamada na TV'],
  ['Registrar a consulta', 'Digitar durante ou depois do atendimento', 'A IA escreve o rascunho e você assina'],
  ['Prescrever', 'Copiar os dados para outro site', 'Memed no prontuário, com os dados preenchidos'],
  ['Ver exames', 'Abrir PDF por PDF', 'Leitura inicial junto do paciente'],
  ['Faturar convênio', 'Guia preenchida à mão', 'TISS com recurso de glosa'],
]

const precoAnual = (id: string) => { const p = PLANOS_PAGOS.find(x => x.id === id)!; return `${p.nome}, R$ ${p.anualMes} por mês` }
export const PERFIS = [
  {
    nome: 'Médico autônomo', titulo: 'Atenda sozinho, sem ficar sozinho com a papelada',
    texto: 'A IA escreve o prontuário e o paciente confirma pelo WhatsApp enquanto você está em consulta.',
    itens: ['Rascunho do prontuário ao fim da consulta', 'Agenda online e portal do paciente', 'Teleconsulta e receita no mesmo lugar'],
    plano: precoAnual('solo'), foto: '/site/medica-video.jpg', alt: 'Médica sorrindo e acenando em uma teleconsulta',
  },
  {
    nome: 'Especialista', titulo: 'O histórico inteiro antes da primeira pergunta',
    texto: 'A IA resume as consultas anteriores e sugere CIDs e condutas, sempre para você aprovar.',
    itens: ['Resumo do paciente antes de começar', 'Leitura inicial de exames em PDF ou imagem', 'Assistente clínico para tirar dúvidas'],
    plano: precoAnual('pro'), foto: '/site/receita-digital.jpg', alt: 'Tablet com uma receita digital na mesa do consultório',
  },
  {
    nome: 'Recepção', titulo: 'Menos telefone, menos fila no balcão',
    texto: 'A Sofia cuida das mensagens e o totem cuida da chegada. A equipe cuida das pessoas.',
    itens: ['Confirmação automática de consultas', 'Triagem, fila e chamada na TV', 'Acesso à agenda, sem acesso ao prontuário'],
    plano: precoAnual('clinica'), foto: '/site/totem.jpg', alt: 'Totem de check-in na recepção de uma clínica',
  },
  {
    nome: 'Clínicas e redes', titulo: 'Várias unidades, um só padrão',
    texto: 'Prontuário, agenda e convênios iguais em todas as clínicas, com os números de cada endereço.',
    itens: ['Várias unidades na mesma conta', 'Produtividade por profissional', 'Suporte prioritário'],
    plano: precoAnual('pro'), foto: '/site/painel-gestao.jpg', alt: 'Notebook com os relatórios da clínica',
  },
]

export const SEGURANCA: Required<Item>[] = [
  { icone: ShieldCheck, titulo: 'LGPD', texto: 'Dados de saúde tratados como sensíveis, com encarregado designado.' },
  { icone: Lock, titulo: 'Criptografia', texto: 'No armazenamento e no tráfego.' },
  { icone: Users, titulo: 'Acesso por função', texto: 'A recepção vê a agenda, nunca o prontuário.' },
  { icone: ArchiveRestore, titulo: 'Backup automático', texto: 'Cópias de segurança feitas todos os dias.' },
  { icone: FileBadge, titulo: 'ICP-Brasil', texto: 'Receitas da Memed com validade legal.' },
  { icone: UserRoundCheck, titulo: 'Revisão médica', texto: 'O texto da IA é rascunho até você assinar.' },
]

const milhar = (n: number) => n.toLocaleString('pt-BR')
export type Plano = { id: string; nome: string; para: string; preco: string; abaixo: string; botao: string; destaque?: boolean; itens: string[] }
export const PLANOS: Plano[] = [
  {
    id: 'gratis', nome: PLANO_GRATIS.nome, para: 'Para experimentar', preco: '0', abaixo: 'Sem cartão e sem prazo', botao: 'Criar conta',
    itens: [`${PLANO_GRATIS.consultasIaMes} consultas com IA por mês`, '1 profissional', 'Agenda e pacientes', 'Receita Memed', 'Teleconsulta'],
  },
  ...PLANOS_PAGOS.map(p => ({
    id: p.id, nome: p.nome, para: p.destaque ? 'O mais vendido' : p.para, preco: p.anualMes,
    abaixo: `no plano anual, ou R$ ${p.mensal} no mensal`, botao: `Escolher ${p.nome}`, destaque: p.destaque,
    itens: [`${milhar(p.creditos)} créditos de IA por mês`, ...p.itens],
  })),
]

export const RECURSOS_POR_PLANO: [string, string, string, string, string][] = [
  ['Créditos de IA por mês', '10', ...PLANOS_PAGOS.map(p => milhar(p.creditos))] as [string, string, string, string, string],
  ['Profissionais', '1', '1', 'Até 3', 'Até 10'],
  ['Prontuário com IA', 'Sim', 'Sim', 'Sim', 'Sim'],
  ['Memed e teleconsulta', 'Sim', 'Sim', 'Sim', 'Sim'],
  ['Portal do paciente', 'Não', 'Sim', 'Sim', 'Sim'],
  ['WhatsApp', 'Conversas', 'Confirmação', 'Sofia completa', 'Sofia completa'],
  ['Recepção, fila, TV e totem', 'Não', 'Não', 'Sim', 'Sim'],
  ['Convênios TISS', 'Não', 'Não', 'Sim', 'Sim'],
  ['Relatórios por profissional', 'Não', 'Não', 'Sim', 'Sim'],
  ['Várias unidades', 'Não', 'Não', 'Não', 'Sim'],
  ['Análise de exames com IA', 'Não', 'Não', 'Não', 'Sim'],
]

export const DUVIDAS: [string, string][] = [
  ['O sistema está em conformidade com a LGPD?', 'Sim. Dados de saúde são tratados como dados sensíveis, com encarregado designado, política de privacidade e consentimento do paciente.'],
  ['A IA pode errar no prontuário?', 'Pode, por isso ela só gera um rascunho. Você revisa, corrige e assina. O controle e a responsabilidade clínica continuam com você.'],
  ['Preciso instalar algo?', 'Não. Funciona no navegador do computador, do tablet ou do celular, sem atualização manual.'],
  ['Posso migrar de outro sistema?', 'Sim. Nossa equipe importa seus dados sem custo, em média em 48 horas. Se preferir, você mesmo importa os pacientes por planilha.'],
  ['Como funciona o plano Grátis?', 'Você cria a conta sem cartão e usa sem prazo: agenda, pacientes, 10 consultas por mês com IA, receitas Memed e teleconsulta.'],
  ['Como contrato um plano?', 'Crie a conta grátis e peça o plano em Planos, dentro do sistema. Nossa equipe libera e combina o pagamento com você.'],
  ['Quanto custa um médico extra?', 'R$ 97 por mês, já com mais 100 créditos de IA.'],
  ['O que são os créditos de IA?', 'Um crédito é uma consulta gravada de até cerca de 20 minutos, com o prontuário escrito pela IA. Pacotes extras: 100 por R$ 89 ou 300 por R$ 249.'],
]

export const RODAPE: { titulo: string; links: [string, string][] }[] = [
  { titulo: 'Produto', links: [['Agenda', '#modulos'], ['Sofia no WhatsApp', '#jornada'], ['Totem e chamada na TV', '#jornada'], ['Prontuário com IA', '#consulta'], ['Receita Memed', '#modulos'], ['Teleconsulta', '#modulos']] },
  { titulo: 'Para quem', links: PERFIS.map(p => [p.nome, '#perfis'] as [string, string]) },
  { titulo: 'Comece', links: [['Criar conta grátis', '/cadastro'], ['Planos e preços', '#planos'], ['Trocar de sistema', '#migracao'], ['Entrar', '/login']] },
  { titulo: 'Ajuda', links: [['Dúvidas frequentes', '#duvidas'], ['Falar com a equipe', WHATSAPP], ['Segurança', '#seguranca']] },
]
