'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Copy, Plus, Trash2 } from '@/components/icones'
import { Button, Card, Icon, IconButton } from '@/components/ui'
import { gerarIdCampo, TIPOS_CAMPO_LABELS } from '@/lib/formularios/templates'
import type { Campo, TipoCampo } from '@/lib/formularios/types'
import EditorCampo from './EditorCampo'
import { confirmar } from '@/components/ui/dialogos'

type Props = {
  campos: Campo[]
  onChange: (campos: Campo[]) => void
}

const TIPOS_CAMPO_ORDEM: TipoCampo[] = ['texto', 'textarea', 'numero', 'select', 'multipla', 'escala', 'data', 'sim_nao']

export default function BuilderCampos({ campos, onChange }: Props) {
  const [seletorAberto, setSeletorAberto] = useState(false)
  const [expandido, setExpandido] = useState<string | null>(null)

  function adicionarCampo(tipo: TipoCampo) {
    const novo: Campo = {
      id: gerarIdCampo('pergunta'),
      tipo,
      label: '',
      obrigatorio: false,
    }
    if (tipo === 'select' || tipo === 'multipla') novo.opcoes = ['Opção 1', 'Opção 2']
    if (tipo === 'escala') { novo.min = 0; novo.max = 10; novo.passo = 1 }
    if (tipo === 'numero') { novo.min = 0; novo.max = 100 }
    
    onChange([...campos, novo])
    setExpandido(novo.id)
    setSeletorAberto(false)
  }

  function atualizarCampo(idx: number, novo: Campo) {
    const lista = [...campos]
    lista[idx] = novo
    onChange(lista)
  }

  async function removerCampo(idx: number) {
    if (!(await confirmar({ titulo: 'Tirar esta pergunta?', mensagem: 'As respostas já recebidas continuam guardadas.', confirmar: 'Tirar', perigo: true }))) return
    onChange(campos.filter((_, i) => i !== idx))
  }

  function moverCampo(idx: number, direcao: 'cima' | 'baixo') {
    const novo = direcao === 'cima' ? idx - 1 : idx + 1
    if (novo < 0 || novo >= campos.length) return
    const lista = [...campos]
    ;[lista[idx], lista[novo]] = [lista[novo], lista[idx]]
    onChange(lista)
  }

  function duplicarCampo(idx: number) {
    const original = campos[idx]
    const copia: Campo = {
      ...JSON.parse(JSON.stringify(original)),
      id: gerarIdCampo(original.label || 'pergunta'),
      label: original.label + ' (cópia)',
    }
    const lista = [...campos]
    lista.splice(idx + 1, 0, copia)
    onChange(lista)
    setExpandido(copia.id)
  }

  return (
    <Card padding={0}>
      <div className="gc-barra"><h2 className="gc-h2" style={{ flex: 1 }}>Perguntas</h2><span className="gc-apoio">{campos.length}</span></div>
      {!campos.length ? <p className="gc-apoio" style={{ padding: '0 20px 16px' }}>Nenhuma pergunta ainda. Inclua a primeira.</p> : (
        <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>{campos.map((campo, idx) => (
          <ItemCampo key={campo.id} campo={campo} idx={idx} total={campos.length} expandido={expandido === campo.id}
            onExpandir={() => setExpandido(expandido === campo.id ? null : campo.id)} onAtualizar={novo => atualizarCampo(idx, novo)}
            onRemover={() => removerCampo(idx)} onMover={d => moverCampo(idx, d)} onDuplicar={() => duplicarCampo(idx)} />
        ))}</ol>
      )}
      <div style={{ padding: '14px 20px 20px', borderTop: campos.length ? '1px solid var(--linha)' : undefined }}>
        {seletorAberto ? (
          <div role="group" aria-label="Tipo da pergunta">
            <p className="gc-apoio" style={{ marginBottom: 8 }}>Como o paciente responde?</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(160px,1fr))', gap: 8 }}>
              {TIPOS_CAMPO_ORDEM.map(tipo => <button key={tipo} type="button" className="gc-opcao" style={{ padding: '10px 14px' }} onClick={() => adicionarCampo(tipo)}>{TIPOS_CAMPO_LABELS[tipo]}</button>)}
            </div>
            <Button variant="ghost" size="sm" style={{ marginTop: 8 }} onClick={() => setSeletorAberto(false)}>Cancelar</Button>
          </div>
        ) : <Button variant="secondary" icon={Plus} onClick={() => setSeletorAberto(true)}>Incluir pergunta</Button>}
      </div>
    </Card>
  )
}

function ItemCampo({ campo, idx, total, expandido, onExpandir, onAtualizar, onRemover, onMover, onDuplicar }: {
  campo: Campo; idx: number; total: number; expandido: boolean; onExpandir: () => void; onAtualizar: (c: Campo) => void; onRemover: () => void; onMover: (d: 'cima' | 'baixo') => void; onDuplicar: () => void
}) {
  const n = idx + 1
  return (
    <li style={{ borderTop: '1px solid var(--linha)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0 4px', flexWrap: 'wrap', padding: '6px 12px 6px 20px' }}>
        <button type="button" aria-expanded={expandido} onClick={onExpandir} style={{ flex: '1 1 220px', minWidth: 0, display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', border: 0, background: 'none', font: 'inherit', fontSize: 14, textAlign: 'left', color: 'var(--texto)', cursor: 'pointer' }}>
          <span style={{ width: 18, color: 'var(--texto-3)', fontVariantNumeric: 'tabular-nums' }}>{n}</span>
          <span style={{ flex: 1, minWidth: 0 }}><b style={{ fontWeight: 500, color: campo.label ? undefined : 'var(--texto-3)' }}>{campo.label || 'Pergunta sem texto'}</b><span style={{ display: 'block', fontSize: 13, color: 'var(--texto-2)' }}>{TIPOS_CAMPO_LABELS[campo.tipo]}{campo.obrigatorio ? ', obrigatória' : ''}</span></span>
          <Icon icon={ChevronDown} size={16} color="var(--icone)" style={{ transform: expandido ? 'rotate(180deg)' : 'none' }} />
        </button>
        <span style={{ display: 'flex', marginLeft: 'auto' }}>
          <IconButton icon={ArrowUp} size={34} disabled={idx === 0} onClick={() => onMover('cima')} aria-label={`Subir pergunta ${n}`} title="Subir" style={idx === 0 ? { opacity: .35 } : undefined} />
          <IconButton icon={ArrowDown} size={34} disabled={idx === total - 1} onClick={() => onMover('baixo')} aria-label={`Descer pergunta ${n}`} title="Descer" style={idx === total - 1 ? { opacity: .35 } : undefined} />
          <IconButton icon={Copy} size={34} onClick={onDuplicar} aria-label={`Duplicar pergunta ${n}`} title="Duplicar" />
          <IconButton icon={Trash2} size={34} onClick={onRemover} aria-label={`Tirar pergunta ${n}`} title="Tirar" />
        </span>
      </div>
      {expandido && <div style={{ padding: '10px 20px 20px', background: 'var(--apagado)' }}><EditorCampo campo={campo} onChange={onAtualizar} /></div>}
    </li>
  )
}
