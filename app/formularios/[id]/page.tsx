'use client'
/** Editor do formulário: dados, perguntas e a prévia de como o paciente vê. */
import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft, ClipboardList } from '@/components/icones'
import { PreviaFormulario } from '@/components/formularios/PreviaFormulario'
import { EstiloGestao } from '@/components/pacientes/base'
import { usePageHeader } from '@/components/shell/header-context'
import { AcoesDoCabecalho, Button, Card, EmptyState, Field, Icon, Input } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { avisoDemo, comDemo, ehDemo } from '@/lib/demo'
import { buscarTemplate, atualizarTemplate } from '@/lib/formularios/templates'
import type { Template, Campo } from '@/lib/formularios/types'
import { TEMPLATES_DEMO } from '../demo'
import BuilderCampos from './BuilderCampos'

export default function EditarTemplatePage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string

  const [loading, setLoading] = useState(true)
  const [template, setTemplate] = useState<Template | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const [nome, setNome] = useState('')
  const [especialidade, setEspecialidade] = useState('')
  const [descricao, setDescricao] = useState('')
  const [campos, setCampos] = useState<Campo[]>([])

  const [salvando, setSalvando] = useState(false)
  const [modificado, setModificado] = useState(false)

  useEffect(() => {
    async function carregar() {
      try {
        const demo = ehDemo()
        const rawMedico = localStorage.getItem('medico')
        const rawAdmin = localStorage.getItem('clinica_admin')
        if (!demo && !rawMedico && !rawAdmin) {
          router.replace('/login')
          return
        }

        // Demonstração: modelo fictício (qualquer id cai no primeiro)
        const t = demo ? (TEMPLATES_DEMO.find(x => x.id === id) || TEMPLATES_DEMO[0]) : await buscarTemplate(id)
        if (!t) {
          setErro('Formulário não encontrado')
          return
        }
        if (t.publico) {
          setErro('Este é um modelo da biblioteca. Para mudar, crie um formulário a partir dele.')
          return
        }

        setTemplate(t)
        setNome(t.nome)
        setEspecialidade(t.especialidade || '')
        setDescricao(t.descricao || '')
        setCampos(Array.isArray(t.campos) ? t.campos : [])
      } catch {
        setErro('O formulário não carregou. Confira a conexão e tente de novo.')
      } finally {
        setLoading(false)
      }
    }
    carregar()
  }, [id, router])

  async function salvar() {
    if (!nome.trim()) {
      notificar('Dê um nome ao formulário', 'erro')
      return
    }
    if (ehDemo()) { setModificado(false); avisoDemo(); return }
    setSalvando(true)
    try {
      const { erro: erroSalvar } = await atualizarTemplate(id, {
        nome: nome.trim(),
        especialidade: especialidade.trim() || null,
        descricao: descricao.trim() || null,
        campos,
      })
      if (erroSalvar) {
        notificar(erroSalvar, 'erro')
      } else {
        notificar('Formulário salvo')
        setModificado(false)
      }
    } finally {
      setSalvando(false)
    }
  }

  // Fechar a aba com mudanças pendentes pede confirmação do navegador
  useEffect(() => {
    if (!modificado) return
    const avisar = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [modificado])

  usePageHeader('Editar formulário', modificado ? 'Mudanças ainda não salvas' : undefined)
  const voltar = <Link className="gc-link" href={comDemo('/formularios')} style={{ gap: 4, justifySelf: 'start' }}><Icon icon={ChevronLeft} size={15} />Formulários</Link>
  const muda = (f: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => { f(e.target.value); setModificado(true) }

  if (loading) return <div className="c360-pagina gc" role="status" aria-label="Carregando"><EstiloGestao /><div className="c360-skel" style={{ height: 180, borderRadius: 16 }} /><div className="c360-skel" style={{ height: 320, borderRadius: 16 }} /></div>
  if (erro || !template) return <div className="c360-pagina gc"><EstiloGestao />{voltar}<Card><EmptyState icon={ClipboardList} titulo="Não dá para abrir este formulário" descricao={erro || 'Ele pode ter sido excluído.'} acao={<Button variant="secondary" onClick={() => router.push(comDemo('/formularios'))}>Ver formulários</Button>} /></Card></div>

  return (
    <div className="c360-pagina gc">
      <EstiloGestao />
      <AcoesDoCabecalho><Button onClick={salvar} disabled={salvando || !modificado || !nome.trim()}>{salvando ? 'Salvando…' : 'Salvar'}</Button></AcoesDoCabecalho>
      {voltar}
      <div className="gc-duas">
        <div className="gc-coluna">
          <Card>
            <div style={{ display: 'grid', gap: 14 }}>
              <Field label="Nome"><Input value={nome} onChange={muda(setNome)} placeholder="Ex.: Triagem antes da consulta" aria-label="Nome" /></Field>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(220px,100%),1fr))', gap: 14 }}>
                <Field label="Especialidade (opcional)"><Input value={especialidade} onChange={muda(setEspecialidade)} placeholder="Ex.: Dermatologia" aria-label="Especialidade" /></Field>
                <Field label="Para que serve (opcional)"><Input value={descricao} onChange={muda(setDescricao)} placeholder="Só a equipe vê" aria-label="Para que serve" /></Field>
              </div>
            </div>
          </Card>
          <BuilderCampos campos={campos} onChange={novos => { setCampos(novos); setModificado(true) }} />
        </div>
        <aside className="gc-lado"><Card><h2 className="gc-h2" style={{ marginBottom: 12 }}>Como o paciente vê</h2><PreviaFormulario nome={nome} campos={campos} /></Card></aside>
      </div>
    </div>
  )
}
