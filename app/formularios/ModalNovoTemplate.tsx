'use client'

import { useEffect, useState } from 'react'
import { ClipboardList, Plus } from '@/components/icones'
import { Modal, Button, Field, Input, Textarea, Icon } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { listarTemplatesGlobais, criarTemplate } from '@/lib/formularios/templates'
import type { Template, Campo } from '@/lib/formularios/types'
import { avisoDemo, ehDemo } from '@/lib/demo'
import { TEMPLATES_DEMO } from './demo'

type Props = {
  clinicaId: string
  onFechar: () => void
  onCriado: (id: string) => void
}

type Etapa = 'escolha' | 'detalhes'

export default function ModalNovoTemplate({ clinicaId, onFechar, onCriado }: Props) {
  const [etapa, setEtapa] = useState<Etapa>('escolha')
  const [globais, setGlobais] = useState<Template[]>([])
  const [loadingGlobais, setLoadingGlobais] = useState(true)
  const [baseSelecionada, setBaseSelecionada] = useState<Template | null>(null)

  const [nome, setNome] = useState('')
  const [especialidade, setEspecialidade] = useState('')
  const [descricao, setDescricao] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (ehDemo()) { setGlobais(TEMPLATES_DEMO.map(t => ({ ...t, id: t.id + '-bib', publico: true }))); setLoadingGlobais(false); return }
    listarTemplatesGlobais().then(setGlobais).finally(() => setLoadingGlobais(false))
  }, [])

  function escolherEmBranco() {
    setBaseSelecionada(null)
    setNome('')
    setEspecialidade('')
    setDescricao('')
    setEtapa('detalhes')
  }

  function escolherModelo(t: Template) {
    setBaseSelecionada(t)
    setNome(t.nome + ' (cópia)')
    setEspecialidade(t.especialidade || '')
    setDescricao(t.descricao || '')
    setEtapa('detalhes')
  }

  async function salvar() {
    if (!nome.trim()) {
      notificar('Dê um nome ao formulário', 'erro')
      return
    }
    if (ehDemo()) { avisoDemo('Demonstração: o formulário não foi criado.'); onFechar(); return }
    setSalvando(true)
    try {
      const campos: Campo[] = baseSelecionada
        ? JSON.parse(JSON.stringify(baseSelecionada.campos || []))
        : []
      
      const { template, erro } = await criarTemplate({
        clinicaId,
        nome: nome.trim(),
        especialidade: especialidade.trim() || null,
        descricao: descricao.trim() || null,
        campos,
      })
      
      if (erro || !template) {
        notificar(erro || 'O formulário não foi criado. Tente de novo.', 'erro')
        return
      }
      onCriado(template.id)
    } finally {
      setSalvando(false)
    }
  }

  if (etapa === 'escolha') return (
    <Modal titulo="Novo formulário" onClose={onFechar} largura={560}>
      <div style={{ display: 'grid', gap: 10 }}>
        <button type="button" className="gc-opcao" onClick={escolherEmBranco}><Icon icon={Plus} size={20} color="var(--azul)" /><span><b style={{ fontWeight: 500 }}>Começar do zero</b><span style={SUB}>Você escreve cada pergunta</span></span></button>
        <p className="gc-apoio" style={{ marginTop: 8 }}>Ou comece por um modelo pronto</p>
        {loadingGlobais ? [0, 1, 2].map(i => <div key={i} className="c360-skel" style={{ height: 62, borderRadius: 12 }} />)
          : !globais.length ? <p className="gc-apoio">Nenhum modelo disponível agora.</p>
            : globais.map(t => {
              const n = Array.isArray(t.campos) ? t.campos.length : 0
              return <button key={t.id} type="button" className="gc-opcao" onClick={() => escolherModelo(t)}><Icon icon={ClipboardList} size={20} color="var(--icone)" /><span style={{ minWidth: 0 }}><b style={{ fontWeight: 500 }}>{t.nome}</b><span style={SUB}>{n} {n === 1 ? 'pergunta' : 'perguntas'}{t.especialidade ? `, ${t.especialidade}` : ''}</span></span></button>
            })}
      </div>
    </Modal>
  )

  return (
    <Modal titulo="Novo formulário" onClose={onFechar} largura={480} rodape={<>
      <Button variant="secondary" onClick={() => setEtapa('escolha')} disabled={salvando}>Voltar</Button>
      <Button type="submit" form="novo-formulario" disabled={salvando || !nome.trim()}>{salvando ? 'Criando…' : 'Criar e editar perguntas'}</Button>
    </>}>
      <form id="novo-formulario" onSubmit={e => { e.preventDefault(); salvar() }} style={{ display: 'grid', gap: 14 }}>
        {baseSelecionada && <p className="gc-apoio">A partir de {baseSelecionada.nome}, com {baseSelecionada.campos?.length || 0} perguntas que você pode mudar.</p>}
        <Field label="Nome"><Input value={nome} onChange={e => setNome(e.target.value)} placeholder="Ex.: Anamnese dermatológica" aria-label="Nome" required autoFocus /></Field>
        <Field label="Especialidade (opcional)"><Input value={especialidade} onChange={e => setEspecialidade(e.target.value)} placeholder="Ex.: Dermatologia" aria-label="Especialidade" /></Field>
        <Field label="Para que serve (opcional)" hint="Só a equipe vê."><Textarea value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="Ex.: triagem antes da avaliação estética" rows={3} aria-label="Para que serve" /></Field>
      </form>
    </Modal>
  )
}

const SUB: React.CSSProperties = { display: 'block', fontSize: 13, color: 'var(--texto-2)', marginTop: 2 }
