'use client'
/** "Consome": insumos e quantidades que saem do estoque quando o procedimento é realizado. */
import { useEffect, useState } from 'react'
import { Plus, Trash2 } from '@/components/icones'
import { tokens as T } from '@/lib/design-tokens'
import { Button, IconButton, Input, Select } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'

export function InsumosDoProcedimento({ procedimentoId }: { procedimentoId: string }) {
  const [itens, setItens] = useState<{ id: string; nome: string; unidade: string }[]>([])
  const [linhas, setLinhas] = useState<{ item_id: string; quantidade: string }[]>([])
  const [carregado, setCarregado] = useState(false)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    Promise.all([
      fetch('/api/estoque').then(r => r.ok ? r.json() : { itens: [] }),
      fetch('/api/estoque?procedimento_id=' + procedimentoId).then(r => r.ok ? r.json() : { insumos: [] }),
    ]).then(([a, b]) => {
      setItens((a.itens || []).filter((i: any) => i.ativo))
      setLinhas((b.insumos || []).map((i: any) => ({ item_id: i.item_id, quantidade: String(i.quantidade) })))
      setCarregado(true)
    }).catch(() => setCarregado(true))
  }, [procedimentoId])

  async function salvar() {
    setSalvando(true)
    try {
      const r = await fetch('/api/estoque', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'insumos', procedimento_id: procedimentoId, insumos: linhas.map(l => ({ item_id: l.item_id, quantidade: Number(l.quantidade) })) }) })
      const j = await r.json().catch(() => ({}))
      notificar(r.ok ? 'Insumos do procedimento salvos' : (j.error || 'Não foi possível salvar.'), r.ok ? undefined : 'erro')
    } finally { setSalvando(false) }
  }

  if (!carregado) return null
  if (!itens.length) return <div style={{ fontSize: 13, color: T.text.tertiary }}>Para dar baixa automática dos insumos, cadastre os itens em Estoque.</div>
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 14, borderTop: '1px solid var(--linha)' }}>
      <div style={{ fontSize: 13, fontWeight: 500 }}>O que sai do estoque ao concluir</div>
      {linhas.map((l, k) => (
        <div key={k} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 90px 34px', gap: 6, alignItems: 'center' }}>
          <Select aria-label="Insumo" value={l.item_id} onChange={e => setLinhas(x => x.map((y, j) => j === k ? { ...y, item_id: e.target.value } : y))}>
            <option value="">Escolha o insumo</option>
            {itens.map(i => <option key={i.id} value={i.id}>{i.nome} ({i.unidade})</option>)}
          </Select>
          <Input aria-label="Quantidade" type="number" min={0} step="0.01" value={l.quantidade} onChange={e => setLinhas(x => x.map((y, j) => j === k ? { ...y, quantidade: e.target.value } : y))} placeholder="Qtd." />
          <IconButton icon={Trash2} onClick={() => setLinhas(x => x.filter((_, j) => j !== k))} aria-label="Remover insumo" />
        </div>
      ))}
      <div style={{ display: 'flex', gap: 6 }}>
        <Button type="button" size="sm" variant="ghost" icon={Plus} onClick={() => setLinhas(x => [...x, { item_id: '', quantidade: '1' }])}>Adicionar insumo</Button>
        <Button type="button" size="sm" variant="secondary" onClick={salvar} disabled={salvando}>{salvando ? 'Salvando' : 'Salvar insumos'}</Button>
      </div>
    </div>
  )
}
