'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { usePageHeader } from '@/components/shell/header-context'
import { BookOpen, Trash2 } from '@/components/icones'
import { Button, Chip, EmptyState, Field, IconButton, Input, SearchInput, Select } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { Bloco, EsqueletoConfig, Painel, PaginaConfig } from '@/components/configuracoes/base'
import { avisoDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'

// Modo demonstração: termos de exemplo (nada é gravado)
const TERMOS_DEMO = [
  { id: 'demo-t1', termo: 'Losartana', descricao: 'Anti-hipertensivo (BRA)', categoria: 'Medicamento' },
  { id: 'demo-t2', termo: 'Levotiroxina', descricao: 'Reposição de hormônio tireoidiano', categoria: 'Medicamento' },
  { id: 'demo-t3', termo: 'Metformina', descricao: 'Antidiabético oral', categoria: 'Medicamento' },
  { id: 'demo-t4', termo: 'Gonartrose', descricao: 'Artrose de joelho', categoria: 'Patologia' },
  { id: 'demo-t5', termo: 'Dislipidemia', descricao: 'Alteração de colesterol e triglicerídeos', categoria: 'Patologia' },
  { id: 'demo-t6', termo: 'MAPA', descricao: 'Monitorização ambulatorial da pressão arterial', categoria: 'Sigla' },
  { id: 'demo-t7', termo: 'HbA1c', descricao: 'Hemoglobina glicada', categoria: 'Sigla' },
  { id: 'demo-t8', termo: 'Lasègue', descricao: 'Manobra de exame da coluna lombar', categoria: 'Procedimento' },
  { id: 'demo-t9', termo: 'Epigástrio', descricao: 'Região superior e central do abdome', categoria: 'Anatomia' },
]

const CATEGORIAS = ['Medicamento', 'Patologia', 'Procedimento', 'Anatomia', 'Sigla', 'Outro']

export default function Dicionario() {
  usePageHeader('Dicionário da IA')
  const router = useRouter()
  const [medico, setMedico] = useState<any>(null)
  const [demo, setDemo] = useState(false)
  const [termos, setTermos] = useState<any[]>([])
  const [carregando, setCarregando] = useState(true)
  const [novoTermo, setNovoTermo] = useState('')
  const [novaDescricao, setNovaDescricao] = useState('')
  const [novaCategoria, setNovaCategoria] = useState('Medicamento')
  const [salvando, setSalvando] = useState(false)
  const [filtro, setFiltro] = useState('')
  const [filtroCategoria, setFiltroCategoria] = useState<string>('todas')

  useEffect(() => {
    if (ehDemo()) { setDemo(true); setMedico(MEDICO_DEMO); setTermos(TERMOS_DEMO); setCarregando(false); return }
    const ca_ = localStorage.getItem('clinica_admin')
    const m = ca_ || localStorage.getItem('medico')
    if (!m) { router.push('/login'); return }
    const med = JSON.parse(m)
    setMedico(med)
    carregarTermos(med.id)
  }, [router])

  const carregarTermos = async (medicoId: string) => {
    const { data } = await supabase
      .from('dicionario_clinico')
      .select('*')
      .eq('medico_id', medicoId)
      .order('categoria', { ascending: true })
    setTermos(data || [])
    setCarregando(false)
  }

  const handleAdicionar = async () => {
    if (!novoTermo.trim()) { notificar('Digite o termo antes de adicionar.', 'erro'); return }
    if (demo) {
      setTermos(prev => [...prev, { id: 'demo-t' + Date.now(), termo: novoTermo.trim(), descricao: novaDescricao.trim(), categoria: novaCategoria }])
      setNovoTermo(''); setNovaDescricao('')
      avisoDemo('Demonstração: o termo aparece só nesta tela.')
      return
    }
    setSalvando(true)
    const { data, error } = await supabase
      .from('dicionario_clinico')
      .insert({ medico_id: medico.id, termo: novoTermo.trim(), descricao: novaDescricao.trim(), categoria: novaCategoria })
      .select().single()
    if (!error && data) {
      setTermos(prev => [...prev, data])
      setNovoTermo(''); setNovaDescricao('')
      notificar('Termo adicionado')
    } else {
      notificar('Não foi possível salvar. Confira a conexão e tente de novo.', 'erro')
    }
    setSalvando(false)
  }

  const handleDeletar = async (id: string) => {
    if (!(await confirmar({ titulo: 'Remover este termo?', mensagem: 'A IA deixa de usar este termo nas próximas transcrições.', confirmar: 'Remover', perigo: true }))) return
    if (demo) { setTermos(prev => prev.filter(t => t.id !== id)); avisoDemo(); return }
    const { error } = await supabase.from('dicionario_clinico').delete().eq('id', id)
    if (error) { notificar('Não foi possível remover. Confira a conexão e tente de novo.', 'erro'); return }
    setTermos(prev => prev.filter(t => t.id !== id))
    notificar('Termo removido')
  }

  const termosFiltrados = termos.filter(t => {
    const txtOk = !filtro || t.termo.toLowerCase().includes(filtro.toLowerCase()) || t.descricao?.toLowerCase().includes(filtro.toLowerCase())
    const catOk = filtroCategoria === 'todas' || t.categoria === filtroCategoria
    return txtOk && catOk
  })

  // Contagem por categoria para os filtros
  const contagem: Record<string, number> = { todas: termos.length }
  for (const cat of CATEGORIAS) contagem[cat] = termos.filter(t => t.categoria === cat).length

  return (
    <PaginaConfig>
      <style dangerouslySetInnerHTML={{ __html: `
        .dic-novo { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1.4fr) 160px auto; gap: 12px; align-items: end; }
        .dic-novo button { height: 38px; }
        .dic-filtros { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
        @media (max-width: 1180px) { .dic-novo { grid-template-columns: repeat(2,minmax(0,1fr)); } }
        @media (max-width: 760px) { .dic-novo { grid-template-columns: minmax(0,1fr); } }
      ` }} />
      <Painel largo titulo="Dicionário da IA" descricao="Remédios, siglas e termos da sua prática. A IA usa esta lista para acertar a transcrição e o prontuário.">
        <form className="dic-novo" onSubmit={e => { e.preventDefault(); handleAdicionar() }}>
          <Field label="Termo"><Input aria-label="Termo" value={novoTermo} onChange={e => setNovoTermo(e.target.value)} placeholder="Ex.: BDZ" /></Field>
          <Field label="O que significa (opcional)"><Input aria-label="O que significa" value={novaDescricao} onChange={e => setNovaDescricao(e.target.value)} placeholder="Ex.: Benzodiazepínico" /></Field>
          <Field label="Categoria">
            <Select aria-label="Categoria" value={novaCategoria} onChange={e => setNovaCategoria(e.target.value)}>
              {CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}
            </Select>
          </Field>
          <Button type="submit" disabled={salvando || !medico}>{salvando ? 'Salvando' : 'Adicionar'}</Button>
        </form>

        <Bloco>
          {termos.length > 0 && (
            <div className="dic-filtros">
              <SearchInput value={filtro} onChange={setFiltro} placeholder="Buscar termo" style={{ flex: '1 1 200px', maxWidth: 280 }} />
              {['todas', ...CATEGORIAS.filter(c => contagem[c])].map(cat => (
                <Chip key={cat} ativo={filtroCategoria === cat} onClick={() => setFiltroCategoria(cat)}>
                  {cat === 'todas' ? 'Todas' : cat} <span style={{ color: 'var(--texto-3)', fontWeight: 400 }}>{contagem[cat]}</span>
                </Chip>
              ))}
            </div>
          )}
          {carregando ? <EsqueletoConfig /> : termosFiltrados.length === 0 ? (
            <EmptyState icon={BookOpen}
              titulo={termos.length === 0 ? 'Nenhum termo cadastrado' : 'Nenhum termo com esse filtro'}
              descricao={termos.length === 0 ? 'Comece pelos remédios e siglas que a IA costuma errar.' : 'Tente outra busca ou outra categoria.'}
              acao={termos.length > 0 && <Button variant="secondary" onClick={() => { setFiltro(''); setFiltroCategoria('todas') }}>Limpar filtros</Button>} />
          ) : (
            <table className="cfg-tab">
              <thead><tr><th>Termo</th><th>O que significa</th><th className="so-largo">Categoria</th><th /></tr></thead>
              <tbody>
                {termosFiltrados.map(t => (
                  <tr key={t.id}>
                    <td className="nome">{t.termo}</td>
                    <td>{t.descricao}</td>
                    <td className="so-largo">{t.categoria}</td>
                    <td className="fim"><IconButton icon={Trash2} size={32} title="Remover" aria-label={`Remover ${t.termo}`} onClick={() => handleDeletar(t.id)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Bloco>
      </Painel>
    </PaginaConfig>
  )
}
