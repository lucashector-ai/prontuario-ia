/**
 * O que o médico DISSE na consulta e vira rascunho de receita, atestado e pedido de exames.
 *
 * A IA só anota o que ouviu; nada aqui emite documento. O que não foi dito (dose, uso, duração) sai
 * marcado para conferir, nunca preenchido por conta própria. A receita é um texto que o médico edita,
 * um remédio por linha ("Nome dose: como usar"), e é esse texto que vai para a Memed quando ele clica.
 */

/** Regras e campos que entram nos prompts de /api/estruturar (com e sem modelo de prontuário). */
export const REGRAS_DITOS = [
  '- "medicamentos": SOMENTE os que o medico prescreveu ou mandou comecar a tomar nesta consulta. Remedio que o paciente JA USA so entra se o medico disse que vai receitar, renovar a receita ou mudar a dose; "pode continuar", "mantem" ou "segue com ele" NAO e receita: deixe fora de "medicamentos" e cite so no plano. NAO inclua remedio que o paciente parou de tomar, que tomou por conta propria, ou que o medico cogitou e descartou (por alergia, por exemplo)',
  '- Em cada medicamento, copie so o que foi dito. Dose, uso ou duracao que NAO foram ditos ficam com texto vazio "". NUNCA complete com a dose habitual',
  '- "atestado_dias": numero de dias de afastamento, so se o medico disse que vai dar atestado e disse quantos dias; senao null',
  '- "exames": SOMENTE os exames que o medico pediu nesta consulta; exame ja feito ou resultado trazido pelo paciente nao entra. Sem pedido, []',
]
export const CAMPOS_DITOS = [
  '  "medicamentos": [{ "nome": "Nome do remedio", "dose": "500 mg ou vazio", "uso": "1 comprimido de 8 em 8 horas ou vazio", "duracao": "7 dias ou uso continuo ou vazio" }],',
  '  "atestado_dias": null,',
  '  "exames": ["Nome do exame"]',
]

export type Ditos = { atestado_dias: number | null; exames: string[] }
/** `memedId`: a apresentação que o médico escolheu no catálogo da Memed. Sem ela, vai como texto livre. */
export type ItemReceita = { nome: string; posologia: string; memedId?: string }

const limpo = (v: unknown, max: number) => typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim().slice(0, max) : ''
const vazio = (s: string) => !s || /^(vazio|null|n\/a|-+|n[ãa]o (foi )?(dit|mencionad|informad|especificad)[oa]s?.*)$/i.test(s)
const campo = (v: unknown, max = 200) => { const s = limpo(v, max); return vazio(s) ? '' : s }
const CONFERIR = /\s*\(confira:[^)]*\)/gi

/** Troca o que a IA devolveu pelo que as telas usam: `receita` (texto) e `ditos`. Formato estranho vira vazio. */
export function separarDitos<T extends Record<string, any>>(prontuario: T) {
  const { medicamentos, atestado_dias, exames, ...resto } = prontuario
  const linhas = (Array.isArray(medicamentos) ? medicamentos : []).slice(0, 20).map((m: any) => {
    // Dois-pontos separa nome e uso na linha: não pode sobrar dentro do nome
    const nome = campo(m?.nome).replace(/:/g, ' '), dose = campo(m?.dose).replace(/:/g, ' '), uso = campo(m?.uso), duracao = campo(m?.duracao)
    if (!nome) return ''
    const falta = [!dose && 'dose', !uso && 'uso', !duracao && 'duração'].filter(Boolean)
    const por = duracao && (/^\d/.test(duracao) ? `por ${duracao}` : duracao)
    return `${[nome, dose].filter(Boolean).join(' ')}: ${[uso, por].filter(Boolean).join(', ')}${falta.length ? ` (confira: não foi dito ${falta.join(', ')})` : ''}`.replace(/:\s+\(/, ': (')
  }).filter(Boolean)
  const dias = Number(atestado_dias)
  return {
    ...resto,
    receita: linhas.join('\n') || null,
    ditos: {
      atestado_dias: atestado_dias !== null && Number.isInteger(dias) && dias >= 1 && dias <= 90 ? dias : null,
      exames: (Array.isArray(exames) ? exames : []).map(e => campo(typeof e === 'string' ? e : e?.nome)).filter(Boolean).slice(0, 30),
    } as Ditos,
  }
}

/** Cada linha do texto da receita vira um item. O aviso "(confira: …)" é para o médico e não vai na receita. */
export function itensDaReceita(texto?: string | null): ItemReceita[] {
  return String(texto || '').split('\n').map(l => l.replace(CONFERIR, '').replace(/^\s*(?:[•*-]|\d+[.)])\s+/, '').trim()).filter(Boolean).map(l => {
    const i = l.indexOf(':')
    return i < 0 ? { nome: l, posologia: '' } : { nome: l.slice(0, i).trim(), posologia: l.slice(i + 1).trim() }
  }).filter(i => i.nome)
}

const chaveItem = (i: ItemReceita) => (i.nome + '|' + i.posologia).toLowerCase().replace(/\s+/g, ' ')
/** Tira o que já saiu em receita: corrigir uma linha depois de emitir não leva as outras de novo. */
export function faltaEmitir(texto: string, emitidos: ItemReceita[]): ItemReceita[] {
  const ja = new Set(emitidos.map(chaveItem))
  return itensDaReceita(texto).filter(i => !ja.has(chaveItem(i)))
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Nomes que não mostram a alergia na cara. Lista curta de propósito: a tela sempre pede para conferir. */
const PARENTES: [RegExp, RegExp][] = [
  [/dipirona|metamizol|novalgina/, /dipirona|metamizol|novalgina|anador|neosaldina|dorflex|lisador|buscopan composto/],
  [/penicilina|amoxicilina|ampicilina|benzetacil/, /cilina|benzetacil|amoxil|clavulin/],
  [/\baas\b|aspirina|acetilsalicilico/, /\baas\b|aspirina|acetilsalicilico|somalgin/],
]
/**
 * Antibióticos e controlados mais comuns. Como texto livre a Memed emite "Receituário Simples", sem a retenção
 * que a farmácia exige: esses o médico escolhe na busca de lá. Lista curta: não achar não quer dizer que é livre.
 */
const COM_RETENCAO = /cilina\b|\bcef(?:alexina|adroxila?|uroxima|triaxona|aclor|ixima|podoxima|prozila?|azolina|epima|tazidima|otaxima)|floxacin[oa]?\b|tromicina\b|espiramicina|clindamicina|gentamicina|amicacina|neomicina|ciclina\b|sulfametoxazol|bactrim|metronidazol|nitrofurantoina|fosfomicina|clavulin|amoxil|benzetacil|azitro|zepam\b|zolam\b|zolpidem|zopiclona|fenidato|ritalina|venvanse|lisdexanfetamina|tramadol|codeina|morfina|oxicodona|metadona|fentanil|fluoxetina|sertralina|citalopram|paroxetina|venlafaxina|duloxetina|bupropiona|trazodona|mirtazapina|triptilina|clomipramina|quetiapina|risperidona|olanzapina|aripiprazol|haloperidol|clorpromazina|carbonato de litio|carbamazepina|valpro|lamotrigina|topiramato|fenitoina|fenobarbital|pregabalina|gabapentina|rivotril|isotretinoina|testosterona|sibutramina|semaglutida|liraglutida|tirzepatida|ozempic|wegovy|mounjaro|saxenda/
/** Remédios do texto que precisam de receita com retenção. */
export const comRetencao = (texto?: string | null) => itensDaReceita(texto).map(i => i.nome).filter(n => COM_RETENCAO.test(semAcento(n)))

/** Linhas da receita que batem com alguma alergia do cadastro. Não achar nada não quer dizer que é seguro. */
export function receitaComAlergia(texto: string | null | undefined, alergias: string[]): { remedio: string; alergia: string }[] {
  return itensDaReceita(texto).flatMap(({ nome }) => {
    const r = semAcento(nome)
    const alergia = alergias.find(a => {
      const al = semAcento(a)
      return PARENTES.some(([x, y]) => x.test(al) && y.test(r))
        || al.split(/[^a-z0-9]+/).some(p => p.length >= 5 && !/^(alergia|alergic[oa]|reacao|remedios?|medicamentos?)$/.test(p) && r.includes(p))
    })
    return alergia ? [{ remedio: nome, alergia }] : []
  })
}
