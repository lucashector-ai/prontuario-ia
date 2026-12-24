export type AbaPainel = 'ia' | 'chat' | 'pessoas'
export type ConexaoSala = 'ok' | 'oscilando' | 'caiu'
export type Mensagem = { de: string; msg: string; hora: string }
export type Anexo = { nome: string; url: string; tipo: string; de: string; hora: string }
export type Insight = { tipo: 'foco' | 'sugestao' | 'alerta'; texto: string; hora: string }
