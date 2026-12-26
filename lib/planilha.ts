import { read, utils, SSF } from 'xlsx'

/**
 * Lê a primeira aba de um arquivo do Excel (.xlsx, .xls e a tabela em HTML que sistemas antigos salvam como .xls).
 * - Célula de data vira "AAAA-MM-DD": o Excel guarda a data como número (31121) e quem importa não reconheceria.
 * - Texto fica como está (`raw`): sem isso, "05/03/1985" seria lido no padrão americano, como 3 de maio.
 * - Número com zeros à esquerda no formato da célula (00000000000) sai como aparece na tela.
 */
export function lerPlanilha(buffer: ArrayBuffer): Record<string, any>[] {
  let wb
  try {
    wb = read(new Uint8Array(buffer), { type: 'array', raw: true, cellNF: true })
  } catch (e: any) {
    throw new Error(/password|encrypt/i.test(String(e?.message))
      ? 'Esta planilha tem senha. Tire a senha no Excel e tente de novo.'
      : 'Não foi possível ler a planilha. Confira o arquivo e tente de novo.')
  }
  const aba = wb.Sheets[wb.SheetNames[0]]
  if (!aba) return []
  const date1904 = !!wb.Workbook?.WBProps?.date1904
  for (const [ref, c] of Object.entries(aba)) {
    if (ref[0] === '!' || c?.t !== 'n' || typeof c.v !== 'number') continue
    const formato = String(c.z || '')
    // A célula é trocada inteira: com o formato de data ainda nela, a biblioteca converteria o texto de novo
    if (SSF.is_date(formato)) {
      const d = c.v >= 1 ? SSF.parse_date_code(c.v, { date1904 }) : null
      const dois = (n: number) => String(n).padStart(2, '0')
      aba[ref] = { t: 's', v: d ? `${d.y}-${dois(d.m)}-${dois(d.d)}` : String(c.w ?? c.v) }
    } else if (/^0{2,}/.test(formato) && c.w) aba[ref] = { t: 's', v: c.w }
  }
  return utils.sheet_to_json<Record<string, any>>(aba, { defval: '' })
}
