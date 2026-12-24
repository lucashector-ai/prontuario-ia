/** Formatação simples das respostas do assistente: **negrito**, _itálico_ em linha inteira e títulos com #. */
export type Trecho = { texto: string; forte?: boolean; apoio?: boolean }

export function trechosDaResposta(texto: string): Trecho[] {
  const saida: Trecho[] = []
  texto.split('\n').forEach((linha, i) => {
    if (i) saida.push({ texto: '\n' })
    const titulo = linha.match(/^#{1,6}\s+(.*)$/)
    if (titulo) { saida.push({ texto: titulo[1].replace(/\*\*/g, ''), forte: true }); return }
    const apoio = linha.match(/^_(.+)_$/)
    if (apoio) { saida.push({ texto: apoio[1], apoio: true }); return }
    linha.split(/\*\*(.+?)\*\*/g).forEach((t, k) => { if (t) saida.push(k % 2 ? { texto: t, forte: true } : { texto: t }) })
  })
  return saida
}
