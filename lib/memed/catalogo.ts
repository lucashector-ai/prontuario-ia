/**
 * Acha no catálogo da Memed o remédio que o médico disse. Pelo catálogo a receita sai com o tipo certo
 * (antibiótico e controlado com retenção); como texto livre sai sempre simples. Aqui só se separa o que
 * bate com o nome e a dose: quem escolhe a apresentação é o médico.
 */
export type OpcaoMemed = { id: string; titulo: string; descricao: string; forma: string; fabricante: string; receituario: string; retencao: boolean }

const plano = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
const DOSE = /(\d+(?:[.,]\d+)*)\s*(mcg|mg|g|ui|u|ml|%)(?:\s*\/\s*(\d+(?:[.,]\d+)?)?\s*(ml|g|dose|h))?(?![a-z])/g
const FORMA = /\b(comprimidos?|capsulas?|gotas|xarope|solucao|suspensao|injetavel|oral|pomada|creme|spray)\b/g

/** "1.000" é mil; "0,5" e "0.125" são decimais. */
const numero = (n: string) => Number(/^[1-9]\d{0,2}(\.\d{3})+$/.test(n) ? n.replace(/\./g, '') : n.replace(',', '.'))
/** O sal vem antes do nome em muitos: "Cloridrato de sertralina". */
const semSal = (s: string) => s.replace(/^(?:(?:di|mono|hemi|bis)?(?:cloridrato|bromidrato|maleato|fosfato|sulfato|sulfato acido|succinato|fumarato|tartarato)|besilato|mesilato|tosilato|bissulfato|brometo|cloreto|citrato|acetato|carbonato|gluconato|nitrato|valerato|(?:di)?propionato|furoato|oxalato|decanoato|enantato|estolato|estearato|lactato|pamoato|palmitato|xinafoato|benzoato) de /, '')

/** "1 g" e "1000 mg" são a mesma dose, "250 mg/5 mL" e "50 mg/mL" também; "500 mg" e "500 mg/mL" não são. */
export function doses(texto: string): string[] {
  return Array.from(plano(texto).matchAll(DOSE)).map(([, n, un, em, por]) => {
    const v = numero(n) / (em ? numero(em) || 1 : 1), emMg = un === 'g' ? v * 1000 : un === 'mcg' ? v / 1000 : v
    return `${+emMg.toFixed(6)}${un === 'g' || un === 'mcg' ? 'mg' : un === 'u' ? 'ui' : un}${por ? '/' + por : ''}`
  })
}
const semDose = (texto: string) => plano(texto).replace(DOSE, ' ').replace(FORMA, ' ').replace(/[^a-z0-9+ ]+/g, ' ').replace(/\s+/g, ' ').trim()

/** O que procurar. A busca deles não entende "500 mg" com espaço: vai "500mg" e, sem resultado, só o nome. */
export function buscas(nome: string): string[] {
  const base = semDose(nome).slice(0, 60), dose = plano(nome).match(DOSE)?.[0]?.replace(/\s+/g, '')
  if (base.length < 3) return []
  return dose ? [`${base} ${dose}`, base] : [base]
}

export function opcoesDoCatalogo(nome: string, apresentacoes: any[]): OpcaoMemed[] {
  const base = semDose(nome), palavras = base.split(/[ +]+/).filter(p => p.length > 2 && p !== 'com'), querDose = doses(nome)
  if (!palavras.length) return []
  const vistos = new Set<string>()
  return (Array.isArray(apresentacoes) ? apresentacoes : []).flatMap(x => {
    const a = x?.attributes || {}, titulo = String(a.titulo || a.descricao || ''), descricao = String(a.descricao || '')
    if (typeof x?.id !== 'string' || !x.id || !titulo || /inativ|descontinu|suspens/i.test(a.status || '')) return []
    const partes = descricao.split('+').map(semDose), daParte = (p: string, parte: string) => parte.split(' ').some(q => q === p || q === p + 'a')
    const comeca = [partes[0], semSal(partes[0])].some(c => daParte(palavras[0], c.split(' ')[0]))
    // Pelo princípio ativo: tudo o que foi dito está ali, e nada a mais. Paracetamol com codeína não é paracetamol
    const porNome = comeca && palavras.every(p => partes.some(x => daParte(p, x))) && partes.every(x => palavras.some(p => daParte(p, semSal(x))))
    const porMarca = !comeca && (semDose(titulo) + ' ').startsWith(base + ' ')
    if (!porNome && !porMarca) return []
    if (querDose.length && !querDose.every(q => doses(descricao).includes(q))) return []
    const forma = String(a.subtitulo || a.forma_fisica || ''), fabricante = String(a.fabricante || '')
    const igual = plano([titulo, forma, fabricante].join('|'))
    if (vistos.has(igual)) return []
    vistos.add(igual)
    const receituario = String(a.receituario || '')
    return [{ id: x.id, titulo, descricao, forma, fabricante, receituario, retencao: !!receituario && !/^simples$/i.test(receituario), generico: /gen[eé]rico/i.test(a.titularidade || '') }]
  }).sort((a, b) => Number(b.generico) - Number(a.generico) || a.titulo.localeCompare(b.titulo, 'pt-BR')).slice(0, 8).map(({ generico: _, ...o }) => o)
}
