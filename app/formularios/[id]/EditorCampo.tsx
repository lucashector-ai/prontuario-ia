'use client'

import { Plus, X } from '@/components/icones'
import { Button, Field, IconButton, Input, Select, Switch } from '@/components/ui'
import { TIPOS_CAMPO_LABELS } from '@/lib/formularios/templates'
import type { Campo, TipoCampo } from '@/lib/formularios/types'

type Props = {
  campo: Campo
  onChange: (campo: Campo) => void
}

const TIPOS: TipoCampo[] = ['texto', 'textarea', 'numero', 'select', 'multipla', 'escala', 'data', 'sim_nao']

export default function EditorCampo({ campo, onChange }: Props) {
  function atualizar<K extends keyof Campo>(chave: K, valor: Campo[K]) {
    onChange({ ...campo, [chave]: valor })
  }

  function atualizarOpcao(idx: number, novoTexto: string) {
    const opcoes = [...(campo.opcoes || [])]
    opcoes[idx] = novoTexto
    atualizar('opcoes', opcoes)
  }

  function adicionarOpcao() {
    const opcoes = [...(campo.opcoes || []), 'Nova opção']
    atualizar('opcoes', opcoes)
  }

  function removerOpcao(idx: number) {
    const opcoes = (campo.opcoes || []).filter((_, i) => i !== idx)
    atualizar('opcoes', opcoes)
  }

  function trocarTipo(novoTipo: TipoCampo) {
    const atualizado: Campo = { ...campo, tipo: novoTipo }
    // Reset campos especificos quando muda o tipo
    if (novoTipo === 'select' || novoTipo === 'multipla') {
      if (!atualizado.opcoes) atualizado.opcoes = ['Opção 1', 'Opção 2']
    } else {
      delete atualizado.opcoes
    }
    if (novoTipo === 'escala') {
      atualizado.min = 0
      atualizado.max = 10
      atualizado.passo = 1
    } else if (novoTipo === 'numero') {
      if (atualizado.min === undefined) atualizado.min = 0
      if (atualizado.max === undefined) atualizado.max = 100
      delete atualizado.passo
    } else {
      delete atualizado.min
      delete atualizado.max
      delete atualizado.passo
    }
    onChange(atualizado)
  }

  const numero = (chave: 'min' | 'max' | 'passo', rotulo: string, vazio?: number) => (
    <Field label={rotulo}><Input type="number" aria-label={rotulo} min={chave === 'passo' ? 1 : undefined} value={campo[chave] ?? vazio ?? ''} onChange={e => atualizar(chave, e.target.value === '' ? vazio : Number(e.target.value))} /></Field>
  )
  const opcoes = campo.opcoes || []

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <Field label="Pergunta"><Input value={campo.label} onChange={e => atualizar('label', e.target.value)} placeholder="Ex.: Qual o motivo da consulta?" aria-label="Pergunta" /></Field>
      <Field label="Como o paciente responde"><Select value={campo.tipo} onChange={e => trocarTipo(e.target.value as TipoCampo)} aria-label="Como o paciente responde">{TIPOS.map(t => <option key={t} value={t}>{TIPOS_CAMPO_LABELS[t]}</option>)}</Select></Field>
      <Field label="Ajuda (opcional)" hint="Aparece logo abaixo da pergunta."><Input value={campo.descricao || ''} onChange={e => atualizar('descricao', e.target.value)} placeholder="Ex.: conte o que você sente e desde quando" aria-label="Ajuda" /></Field>
      {(campo.tipo === 'texto' || campo.tipo === 'textarea' || campo.tipo === 'numero') && <Field label="Exemplo dentro do campo (opcional)"><Input value={campo.placeholder || ''} onChange={e => atualizar('placeholder', e.target.value)} aria-label="Exemplo dentro do campo" /></Field>}
      {(campo.tipo === 'select' || campo.tipo === 'multipla') && (
        <Field label="Opções" hint={campo.tipo === 'multipla' ? 'O paciente pode marcar mais de uma.' : 'O paciente escolhe só uma.'}>
          <div style={{ display: 'grid', gap: 8 }}>
            {opcoes.map((o, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Input value={o} onChange={e => atualizarOpcao(i, e.target.value)} placeholder={`Opção ${i + 1}`} aria-label={`Opção ${i + 1}`} />
                <IconButton icon={X} disabled={opcoes.length <= 1} onClick={() => removerOpcao(i)} aria-label={`Tirar opção ${i + 1}`} title="Tirar opção" style={opcoes.length <= 1 ? { opacity: .35 } : undefined} />
              </div>
            ))}
            <Button variant="secondary" size="sm" icon={Plus} onClick={adicionarOpcao} style={{ justifySelf: 'start' }}>Incluir opção</Button>
          </div>
        </Field>
      )}
      {(campo.tipo === 'numero' || campo.tipo === 'escala') && <div style={{ display: 'grid', gridTemplateColumns: `repeat(${campo.tipo === 'escala' ? 3 : 2},minmax(0,1fr))`, gap: 12 }}>{numero('min', 'De')}{numero('max', 'Até')}{campo.tipo === 'escala' && numero('passo', 'De quanto em quanto', 1)}</div>}
      <Switch checked={!!campo.obrigatorio} onChange={v => atualizar('obrigatorio', v)} label="Resposta obrigatória" descricao="O paciente só envia depois de responder." />
    </div>
  )
}
