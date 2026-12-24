/**
 * E-mail para usar em `ilike` sem curinga nenhum. "_" e "%" fazem parte do e-mail e são escapados.
 * O "*" também vale como curinga na API do banco e não tem escape: e-mail com ele nunca encontra ninguém.
 */
export function emailExato(email: unknown): string {
  const e = String(email ?? '').trim().toLowerCase()
  return !e || e.includes('*') ? '-' : e.replace(/[\\%_]/g, c => '\\' + c)
}
