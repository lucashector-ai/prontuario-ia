'use client'
/** Antes de abrir a Memed: qual apresentação do catálogo é cada remédio dito. O médico escolhe: sem escolha, vai como texto. */
import { useEffect, useRef, useState } from 'react'
import { Badge, Button, Modal, ModalAcoes } from '@/components/ui'
import type { ItemReceita } from '@/lib/consulta/ditos'
import { log } from '@/lib/logger'
import type { OpcaoMemed } from '@/lib/memed/catalogo'

const linha: React.CSSProperties = { display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 12px', border: '1px solid #E6E7EB', borderRadius: 10, cursor: 'pointer', fontSize: 14, lineHeight: 1.45 }

export function EscolherNaMemed({ medicoId, itens, antes, onPronto, onFechar }: {
  medicoId: string; itens: ItemReceita[]
  /** O que já foi escolhido nesta consulta: reabrir mantém, senão o mesmo remédio iria duas vezes. */
  antes?: ItemReceita[]
  onPronto: (itens: ItemReceita[]) => void; onFechar: () => void
}) {
  const [opcoes, setOpcoes] = useState<Record<string, OpcaoMemed[]> | null>(null)
  const [escolha, setEscolha] = useState<Record<number, string>>({})
  const pronto = useRef(onPronto); pronto.current = onPronto

  useEffect(() => {
    let saiu = false
    const parar = new AbortController(), prazo = setTimeout(() => parar.abort(), 12000)
    ;(async () => {
      let achou: Record<string, OpcaoMemed[]> = {}
      try {
        const pedir = (rota: string, corpo: object) => fetch('/api/memed/' + rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: parar.signal, body: JSON.stringify({ medico_id: medicoId, ...corpo }) })
        // Primeiro o acesso do médico: a busca usa. Se faltar algo no cadastro, a própria tela da Memed explica
        const r = (await pedir('prescritor', {})).ok ? await pedir('catalogo', { nomes: itens.map(i => i.nome) }) : null
        if (r?.ok) achou = (await r.json())?.opcoes || {}
      } catch (e) { if (!saiu) log.warn('[Memed] catálogo não respondeu', e) }
      clearTimeout(prazo)
      if (saiu) return
      // Nada encontrado: segue como texto, sem uma tela a mais
      if (!itens.some(i => achou[i.nome]?.length)) pronto.current(itens)
      else {
        setEscolha(Object.fromEntries(itens.flatMap((i, n) => {
          const id = antes?.find(a => a.nome === i.nome && a.posologia === i.posologia)?.memedId
          return id && achou[i.nome]?.some(o => o.id === id) ? [[n, id]] : []
        })))
        setOpcoes(achou)
      }
    })()
    return () => { saiu = true; clearTimeout(prazo); parar.abort() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!opcoes) return <Modal titulo="Prescrever com a Memed" onClose={onFechar} largura={420}><p role="status" style={{ margin: 0, fontSize: 14, color: 'var(--texto-2)' }}>Procurando os remédios na Memed…</p></Modal>

  const levar = () => onPronto(itens.map((i, n) => escolha[n] ? { ...i, memedId: escolha[n] } : i))
  return (
    <Modal titulo="Escolha os remédios na Memed" onClose={onFechar} largura={560}>
      <p style={{ margin: '0 0 16px', fontSize: 14, lineHeight: 1.5, color: 'var(--texto-2)' }}>Escolhendo aqui, a receita já sai do tipo certo. O que ficar como texto sai em receita simples. Na Memed, confira a quantidade: ela começa em 1 embalagem.</p>
      <div style={{ display: 'grid', gap: 18 }}>
        {itens.map((i, n) => {
          const lista = opcoes[i.nome] || []
          return (
            <fieldset key={n} style={{ border: 0, margin: 0, padding: 0, minWidth: 0, display: 'grid', gap: 8 }}>
              <legend style={{ padding: 0, marginBottom: 8, fontSize: 14 }}><b style={{ fontWeight: 600 }}>{i.nome}</b>{i.posologia && <span style={{ color: 'var(--texto-2)' }}>: {i.posologia}</span>}</legend>
              {lista.map(o => (
                <label key={o.id} style={linha}>
                  <input type="radio" name={'remedio-' + n} checked={escolha[n] === o.id} onChange={() => setEscolha(e => ({ ...e, [n]: o.id }))} style={{ marginTop: 3 }} />
                  <span style={{ flex: 1, minWidth: 0 }}><b style={{ fontWeight: 600 }}>{o.titulo}</b>{o.descricao && o.descricao !== o.titulo && ` (${o.descricao})`}<br /><span style={{ color: 'var(--texto-2)', fontSize: 13 }}>{[o.forma, o.fabricante].filter(Boolean).join(', ')}</span></span>
                  {o.retencao && <Badge tone="warning">Com retenção</Badge>}
                </label>
              ))}
              {lista.length ? (
                <label style={linha}><input type="radio" name={'remedio-' + n} checked={!escolha[n]} onChange={() => setEscolha(({ [n]: _, ...e }) => e)} style={{ marginTop: 3 }} /><span>Nenhuma destas, levar como texto</span></label>
              ) : <p style={{ margin: 0, fontSize: 13, color: 'var(--texto-2)' }}>Não achamos este na Memed. Ele vai como texto, e lá você pode buscar de outro jeito.</p>}
            </fieldset>
          )
        })}
      </div>
      <ModalAcoes><Button variant="secondary" onClick={onFechar}>Voltar</Button><Button onClick={levar}>Abrir a Memed</Button></ModalAcoes>
    </Modal>
  )
}
