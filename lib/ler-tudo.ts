/** Lê tudo de mil em mil (limite do banco). A primeira página diz o total; as outras vêm juntas, cinco por vez. */
export async function lerTudo(montar: (de: number, ate: number) => PromiseLike<{ data: any[] | null; error: any; count: number | null }>) {
  const ler = async (de: number) => { const r = await montar(de, de + 999); if (r.error) throw r.error; return r }
  const primeira = await ler(0), out: any[] = [...(primeira.data || [])]
  const faltam = Array.from({ length: Math.max(0, Math.ceil((primeira.count || 0) / 1000) - 1) }, (_, i) => (i + 1) * 1000)
  for (let i = 0; i < faltam.length; i += 5) for (const r of await Promise.all(faltam.slice(i, i + 5).map(ler))) out.push(...(r.data || []))
  return out
}
