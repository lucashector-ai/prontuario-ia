'use client'
/**
 * Faturamento de convênios no padrão TISS (ANS).
 * Fluxo: operadora → guias → lote → XML exportado e enviado no portal da operadora → retorno (pagamento/glosa).
 * ?demo=1 mostra dados de exemplo sem gravar nada. ?guia=<id> abre a guia no editor.
 */
import React, { useEffect, useState } from 'react'
import { Info } from '@/components/icones'
import { Tabs, Icon } from '@/components/ui'
import { EstiloRelatorios } from '@/components/relatorios/comuns'
import { usePageHeader } from '@/components/shell/header-context'
import type { Guia } from '@/lib/tiss/tipos'
import { useFaturamento } from './useFaturamento'
import { CSS_FATURAMENTO } from './comum'
import { AbaGuias } from './AbaGuias'
import { AbaLotes } from './AbaLotes'
import { AbaRecebimentos } from './AbaRecebimentos'
import { AbaOperadoras } from './AbaOperadoras'
import { EditorGuia } from './EditorGuia'

type Aba = 'guias' | 'lotes' | 'recebimentos' | 'operadoras'

export default function FaturamentoPage() {
  usePageHeader('Convênios')
  const fat = useFaturamento()
  // ?aba=recebimentos (avisos do sino levam direto à aba certa)
  const [aba, setAba] = useState<Aba>('guias')
  useEffect(() => {
    const a = new URLSearchParams(window.location.search).get('aba')
    if (['guias', 'lotes', 'recebimentos', 'operadoras'].includes(a || '')) setAba(a as Aba)
  }, [])
  const [editando, setEditando] = useState<Guia | null>(null)

  // ?guia=<id> → abre o editor quando os dados chegarem
  useEffect(() => {
    if (!fat.guiaInicial || fat.carregando) return
    const g = fat.guias.find(x => x.id === fat.guiaInicial)
    if (g) setEditando(g)
    window.history.replaceState(null, '', window.location.pathname + (fat.demo ? '?demo=1' : ''))
  }, [fat.guiaInicial, fat.carregando]) // eslint-disable-line react-hooks/exhaustive-deps

  // Mantém o editor sincronizado com a guia atualizada na lista
  useEffect(() => {
    if (editando?.id) {
      const atual = fat.guias.find(g => g.id === editando.id)
      if (atual && atual !== editando) setEditando(atual)
    }
  }, [fat.guias]) // eslint-disable-line react-hooks/exhaustive-deps

  const abrirGuia = (g: Guia) => setEditando(g)
  const [recorrer, setRecorrer] = useState<Guia | null>(null) // "Recorrer" na lista de guias abre o recurso em Recebimentos
  const irPara = (a: string) => { setRecorrer(null); setAba(a as Aba) }
  const nEnviadas = fat.guias.filter(g => g.status === 'enviada').length
  const nAbertos = fat.lotes.filter(l => l.status === 'aberto').length

  const nome = (label: string, n: number) => (fat.carregando || !n ? label : `${label} ${n}`)

  const abas = (
    <Tabs ativa={aba} onChange={irPara} style={{ marginBottom: 0 }} tabs={[
      { id: 'guias', label: nome('Guias', fat.guias.length) },
      { id: 'lotes', label: nome('Lotes', nAbertos) },
      { id: 'recebimentos', label: nome('Recebimentos e glosas', nEnviadas) },
      { id: 'operadoras', label: 'Operadoras' },
    ]} />
  )

  return (
    <div className="c360-pagina fat">
      <EstiloRelatorios />
      <style dangerouslySetInnerHTML={{ __html: CSS_FATURAMENTO }} />

      {fat.semMigration && !fat.demo && (
        <p role="status" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0, fontSize: 13, color: 'var(--atencao)' }}>
          <Icon icon={Info} size={16} /> O faturamento de convênios ainda não está ativo na sua conta. Fale com o suporte do Clinical 360 para liberar.
        </p>
      )}

      {aba === 'guias' && <AbaGuias fat={fat} abas={abas} abrirGuia={abrirGuia} irPara={irPara} recorrer={(g) => { setRecorrer(g); setAba('recebimentos') }} />}
      {aba === 'lotes' && <AbaLotes fat={fat} abas={abas} abrirGuia={abrirGuia} irPara={irPara} />}
      {aba === 'recebimentos' && <AbaRecebimentos fat={fat} abas={abas} abrirGuia={abrirGuia} recorrer={recorrer} />}
      {aba === 'operadoras' && <AbaOperadoras fat={fat} abas={abas} />}

      {editando && <EditorGuia fat={fat} guia={editando} onClose={() => setEditando(null)} />}
    </div>
  )
}
