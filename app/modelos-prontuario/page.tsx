'use client'

/**
 * Modelos de prontuário: seções que a IA usa para estruturar a consulta.
 * Modelos do sistema (código) + personalizados (tabela modelos_prontuario, migration 0014).
 * `?demo=1`: dados de exemplo, nada é gravado.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, Trash2, ChevronUp, ChevronDown, GripVertical, FileText } from '@/components/icones'
import { supabase } from '@/lib/supabase'
import { tokens } from '@/lib/design-tokens'
import { usePageHeader } from '@/components/shell/header-context'
import {
  Button, IconButton, Badge, Input, Textarea, Field, Select, Checkbox, Switch, EmptyState, SegmentedControl,
} from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { EsqueletoConfig, PaginaConfig } from '@/components/configuracoes/base'
import { ESPECIALIDADES_CFM } from '@/lib/especialidades'
import {
  CHAVE_MODELO_PADRAO, ID_MODELO_SOAP, novoIdSecao, sugerirModeloPorEspecialidade,
  type CampoSoap, type ModeloProntuario, type SecaoModelo,
} from '@/lib/ai/modelos-prontuario'
import { useModelosProntuario } from '@/components/ia/useModelosProntuario'
import { ehDemo } from '@/lib/demo'

const T = tokens

const CAMPOS_SOAP: Array<{ value: '' | CampoSoap; label: string }> = [
  { value: '', label: 'Automático' },
  { value: 'subjetivo', label: 'Subjetivo' },
  { value: 'objetivo', label: 'Objetivo' },
  { value: 'avaliacao', label: 'Avaliação' },
  { value: 'plano', label: 'Plano' },
]

const ehNovo = (id: string) => id.startsWith('novo-')
const lerLS = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const gravarLS = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch {} }

export default function ModelosProntuarioPage() {
  usePageHeader('Modelos de prontuário')

  const [demo, setDemo] = useState(false)
  const [pronto, setPronto] = useState(false)
  useEffect(() => {
    setDemo(ehDemo())
    setPronto(true)
  }, [])

  return <PaginaConfig>{pronto ? <Conteudo demo={demo} /> : <div className="cfg-painel"><EsqueletoConfig /></div>}</PaginaConfig>
}

function Conteudo({ demo }: { demo: boolean }) {
  const { sistema, personalizados, setPersonalizados, carregando, semTabela, dono } = useModelosProntuario({ demo })
  const [selId, setSelId] = useState<string>(ID_MODELO_SOAP)
  const detalhe = useRef<HTMLElement>(null)
  const vistoAntes = useRef(selId)
  // Em tela estreita o modelo abre embaixo da lista: leva a pessoa até ele
  useEffect(() => {
    if (vistoAntes.current === selId) return
    vistoAntes.current = selId
    if (window.matchMedia('(max-width: 1100px)').matches) detalhe.current?.scrollIntoView({ block: 'start' })
  }, [selId])
  const [rascunho, setRascunho] = useState<ModeloProntuario | null>(null)
  const [sujo, setSujo] = useState(false)
  const [aba, setAba] = useState<'editar' | 'previa'>('editar')
  const [salvando, setSalvando] = useState(false)
  const [padraoLS, setPadraoLS] = useState<string | null>(null)

  useEffect(() => { setPadraoLS(lerLS(CHAVE_MODELO_PADRAO)) }, [])

  const sugeridoId = sugerirModeloPorEspecialidade(dono.especialidade)
  const padraoId = personalizados.find(m => m.padrao)?.id || padraoLS || ID_MODELO_SOAP
  const todos = useMemo(() => [...sistema, ...personalizados], [sistema, personalizados])
  const selecionado = rascunho && rascunho.id === selId ? rascunho : todos.find(m => m.id === selId) || sistema[0]
  const podeGravar = demo || (!semTabela && (!!dono.medicoId || !!dono.clinicaId))

  const pedirDescarte = async () => {
    if (!sujo) return true
    return confirmar({ titulo: 'Descartar alterações?', mensagem: 'As mudanças neste modelo ainda não foram salvas.', confirmar: 'Descartar', perigo: true })
  }

  const abrir = async (m: ModeloProntuario) => {
    if (m.id === selId) return
    if (!(await pedirDescarte())) return
    setSelId(m.id)
    setRascunho(m.sistema ? null : clonar(m))
    setSujo(false)
    setAba(m.sistema ? 'previa' : 'editar')
  }

  const novo = async (base?: ModeloProntuario) => {
    if (!(await pedirDescarte())) return
    const m: ModeloProntuario = base
      ? { ...clonar(base), id: 'novo-' + Date.now(), nome: base.nome + ' (cópia)', sistema: false, padrao: false }
      : {
        id: 'novo-' + Date.now(), nome: '', especialidade: dono.especialidade || '', padrao: false,
        secoes: [
          { id: novoIdSecao('queixa'), titulo: 'Queixa principal', instrucao: '', obrigatoria: true, soap: 'subjetivo' },
          { id: novoIdSecao('conduta'), titulo: 'Conduta', instrucao: '', obrigatoria: true, soap: 'plano' },
        ],
      }
    m.secoes = m.secoes.map(s => ({ ...s, id: novoIdSecao(s.titulo) }))
    setRascunho(m); setSelId(m.id); setSujo(true); setAba('editar')
  }

  const alterar = (patch: Partial<ModeloProntuario>) => {
    setRascunho(r => (r ? { ...r, ...patch } : r)); setSujo(true)
  }
  const alterarSecao = (i: number, patch: Partial<SecaoModelo>) => {
    setRascunho(r => (r ? { ...r, secoes: r.secoes.map((s, j) => (j === i ? { ...s, ...patch } : s)) } : r)); setSujo(true)
  }
  const mover = (de: number, para: number) => {
    setRascunho(r => {
      if (!r || para < 0 || para >= r.secoes.length || de === para) return r
      const secoes = [...r.secoes]
      const [x] = secoes.splice(de, 1)
      secoes.splice(para, 0, x)
      return { ...r, secoes }
    })
    setSujo(true)
  }
  const removerSecao = (i: number) => {
    setRascunho(r => (r ? { ...r, secoes: r.secoes.filter((_, j) => j !== i) } : r)); setSujo(true)
  }
  const adicionarSecao = () => {
    setRascunho(r => (r ? { ...r, secoes: [...r.secoes, { id: novoIdSecao(), titulo: '', instrucao: '', obrigatoria: false }] } : r)); setSujo(true)
  }

  const salvar = async () => {
    if (!rascunho) return
    const secoes = rascunho.secoes.filter(s => s.titulo.trim())
    if (!rascunho.nome.trim()) { notificar('Dê um nome ao modelo.', 'erro'); return }
    if (!secoes.length) { notificar('Adicione pelo menos uma seção com título.', 'erro'); return }
    const limpo: ModeloProntuario = { ...rascunho, nome: rascunho.nome.trim(), secoes: secoes.map(s => ({ ...s, titulo: s.titulo.trim() })) }

    if (demo) {
      const final = ehNovo(limpo.id) ? { ...limpo, id: 'demo-' + Date.now(), criado_em: new Date().toISOString() } : limpo
      setPersonalizados(p => ehNovo(limpo.id) ? [final, ...p] : p.map(x => (x.id === final.id ? final : x)))
      setRascunho(final); setSelId(final.id); setSujo(false)
      notificar('Demonstração: o modelo aparece só nesta tela.', 'info')
      return
    }
    if (!podeGravar) { notificar('Os modelos próprios ainda não estão ativos na sua conta. Fale com o suporte do Clinical 360 para liberar.', 'erro'); return }

    setSalvando(true)
    const linha = {
      nome: limpo.nome,
      especialidade: limpo.especialidade || null,
      secoes: limpo.secoes,
      padrao: !!limpo.padrao,
      medico_id: dono.medicoId,
      clinica_id: dono.clinicaId,
    }
    const res = ehNovo(limpo.id)
      ? await supabase.from('modelos_prontuario').insert(linha).select('*').single()
      : await supabase.from('modelos_prontuario').update(linha).eq('id', limpo.id).select('*').single()
    setSalvando(false)
    if (res.error || !res.data) { notificar('Não foi possível salvar o modelo. Confira a conexão e tente de novo.', 'erro'); return }
    const final: ModeloProntuario = { ...limpo, id: res.data.id, criado_em: res.data.criado_em }
    setPersonalizados(p => ehNovo(limpo.id) ? [final, ...p] : p.map(x => (x.id === final.id ? final : x)))
    setRascunho(final); setSelId(final.id); setSujo(false)
    notificar('Modelo salvo')
  }

  const excluir = async () => {
    if (!rascunho) return
    if (ehNovo(rascunho.id)) { setRascunho(null); setSelId(ID_MODELO_SOAP); setSujo(false); return }
    const ok = await confirmar({ titulo: 'Excluir modelo?', mensagem: `"${rascunho.nome}" deixará de aparecer na nova consulta. Prontuários já gerados não mudam.`, confirmar: 'Excluir', perigo: true })
    if (!ok) return
    if (!demo) {
      const { error } = await supabase.from('modelos_prontuario').delete().eq('id', rascunho.id)
      if (error) { notificar('Não foi possível excluir o modelo. Confira a conexão e tente de novo.', 'erro'); return }
    }
    setPersonalizados(p => p.filter(x => x.id !== rascunho.id))
    if (padraoLS === rascunho.id) { gravarLS(CHAVE_MODELO_PADRAO, ID_MODELO_SOAP); setPadraoLS(ID_MODELO_SOAP) }
    setRascunho(null); setSelId(ID_MODELO_SOAP); setSujo(false)
    notificar(demo ? 'Demonstração: nada foi excluído de verdade.' : 'Modelo excluído')
  }

  const tornarPadrao = async (m: ModeloProntuario) => {
    if (m.id === padraoId) return
    if (ehNovo(m.id)) { notificar('Salve o modelo antes de usar como padrão.', 'info'); return }
    if (!demo && !m.sistema && podeGravar) {
      // Só um personalizado padrão por dono
      const anteriores = personalizados.filter(x => x.padrao && x.id !== m.id).map(x => x.id)
      if (anteriores.length) await supabase.from('modelos_prontuario').update({ padrao: false }).in('id', anteriores)
      const { error } = await supabase.from('modelos_prontuario').update({ padrao: true }).eq('id', m.id)
      if (error) { notificar('Não foi possível mudar o modelo padrão. Confira a conexão e tente de novo.', 'erro'); return }
    } else if (!demo && m.sistema && podeGravar) {
      const anteriores = personalizados.filter(x => x.padrao).map(x => x.id)
      if (anteriores.length) await supabase.from('modelos_prontuario').update({ padrao: false }).in('id', anteriores)
    }
    setPersonalizados(p => p.map(x => ({ ...x, padrao: !m.sistema && x.id === m.id })))
    if (rascunho) setRascunho(r => (r ? { ...r, padrao: !m.sistema && r.id === m.id } : r))
    gravarLS(CHAVE_MODELO_PADRAO, m.id); setPadraoLS(m.id)
    notificar(`${m.nome} agora é o modelo padrão`)
  }

  const editavel = !!rascunho && rascunho.id === selId

  const nSecoes = (m: ModeloProntuario) => `${m.secoes.length} ${m.secoes.length === 1 ? 'seção' : 'seções'}`
  const item = (m: ModeloProntuario, extra?: string) => (
    <button key={m.id} type="button" className="mp-item" aria-pressed={selId === m.id} onClick={() => abrir(m)}>
      <span><b>{m.nome || 'Novo modelo'}</b><small>{ehNovo(m.id) ? 'Rascunho' : `${m.especialidade || 'Geral'}, ${nSecoes(m)}`}</small></span>
      {padraoId === m.id ? <em>Padrão</em> : extra ? <em>{extra}</em> : null}
    </button>
  )

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        .mp-grid { display: grid; grid-template-columns: 264px minmax(0, 1fr); gap: 16px; align-items: start; }
        .mp-lista { padding: 16px 12px; background: #fff; border: 1px solid ${T.border.default}; border-radius: 16px; min-width: 0; }
        .mp-lista h2 { margin: 18px 10px 6px; font-size: 13px; font-weight: 400; color: var(--texto-3); }
        .mp-item { width: 100%; display: flex; align-items: center; gap: 8px; min-height: 50px; padding: 6px 10px; border: 0; border-radius: 10px; background: none; font: inherit; text-align: left; cursor: pointer; }
        .mp-item:hover { background: var(--passar); } .mp-item[aria-pressed="true"] { background: var(--azul-suave); }
        .mp-item > span { flex: 1; min-width: 0; }
        .mp-item b { display: block; font-size: 13.5px; font-weight: 500; color: var(--texto); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .mp-item small { display: block; font-size: 12.5px; color: var(--texto-3); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .mp-item em { font-style: normal; font-size: 12.5px; color: var(--azul-texto); }
        .mp-secao { border-bottom: 1px solid var(--linha); padding: 16px 0; display: flex; flex-direction: column; gap: 10px; }
        .mp-secao-top { display: flex; align-items: center; gap: 6px; }
        .mp-secao-meta { display: flex; align-items: center; gap: 8px 20px; flex-wrap: wrap; }
        .mp-previa h3 { margin: 0; font-size: 14px; font-weight: 600; } .mp-previa h3 span { font-weight: 400; font-size: 13px; color: var(--texto-3); }
        .mp-previa p { margin: 4px 0 0; font-size: 13.5px; line-height: 1.55; color: var(--texto-2); }
        .mp-previa > div + div { margin-top: 18px; }
        @media (max-width: 1100px) { .mp-grid { grid-template-columns: minmax(0, 1fr); } .mp-lista > div { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 2px; } }
        @media (max-width: 760px) { .mp-secao-top .mp-pega { display: none !important; } }
      ` }} />

      {semTabela && !demo && <p role="status" style={{ margin: 0, fontSize: 13.5, color: 'var(--atencao)' }}>Os modelos próprios ainda não estão ativos na sua conta. Os modelos prontos funcionam normalmente.</p>}

      <div className="mp-grid">
        <nav className="mp-lista" aria-label="Modelos">
          <Button icon={Plus} block variant={editavel ? 'secondary' : 'primary'} onClick={() => novo()}>Novo modelo</Button>
          <h2>Meus modelos</h2>
          {carregando ? <EsqueletoConfig linhas={2} /> : (
            <div>
              {rascunho && ehNovo(rascunho.id) && item(rascunho)}
              {personalizados.map(m => item(rascunho && rascunho.id === m.id ? rascunho : m))}
            </div>
          )}
          {!carregando && !personalizados.length && !(rascunho && ehNovo(rascunho.id)) && <p className="cfg-apoio" style={{ margin: '0 10px' }}>Crie um do zero ou duplique um modelo pronto.</p>}
          <h2>Prontos</h2>
          <div>{sistema.map(m => item(m, m.id === sugeridoId && m.id !== ID_MODELO_SOAP ? 'Sugerido' : undefined))}</div>
        </nav>

        <section ref={detalhe} className="cfg-painel" style={{ scrollMarginTop: 12 }} aria-label={selecionado.nome || 'Novo modelo'}>
          <div className="cfg-cab">
            <div>
              <h2>{selecionado.nome || 'Novo modelo'}</h2>
              <p>{selecionado.especialidade || 'Geral'}, {nSecoes(selecionado)}. {selecionado.descricao || 'Define as partes do prontuário que a IA escreve.'}</p>
            </div>
            <div className="cfg-acoes">
              {sujo && <Badge tone="warning" dot>Não salvo</Badge>}
              {padraoId !== selecionado.id && !ehNovo(selecionado.id) && <Button variant="secondary" onClick={() => tornarPadrao(selecionado)}>Usar como padrão</Button>}
              <Button variant="secondary" onClick={() => novo(selecionado)}>Duplicar</Button>
              {editavel && <IconButton icon={Trash2} title="Excluir modelo" onClick={excluir} />}
            </div>
          </div>
          <div className="cfg-corpo">
            {editavel && <SegmentedControl<'editar' | 'previa'> value={aba} onChange={setAba} options={[{ value: 'editar', label: 'Editar' }, { value: 'previa', label: 'Prévia' }]} />}
            {editavel && aba === 'editar' && rascunho ? (
              <Editor
                m={rascunho} padrao={padraoId === rascunho.id}
                onAlterar={alterar} onAlterarSecao={alterarSecao} onMover={mover} onRemover={removerSecao} onAdicionar={adicionarSecao}
                onPadrao={() => tornarPadrao(rascunho)}
              />
            ) : <Previa m={selecionado} />}
            {editavel && (
              <div className="cfg-acoes">
                <Button onClick={salvar} disabled={salvando || !sujo}>{salvando ? 'Salvando' : 'Salvar modelo'}</Button>
                {sujo && !ehNovo(rascunho!.id) && (
                  <Button variant="secondary" onClick={() => { const orig = personalizados.find(x => x.id === rascunho!.id); if (orig) setRascunho(clonar(orig)); setSujo(false) }}>Descartar</Button>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  )
}

// ── Editor ──────────────────────────────────────────────────────────────────

function Editor({ m, padrao, onAlterar, onAlterarSecao, onMover, onRemover, onAdicionar, onPadrao }: {
  m: ModeloProntuario
  padrao: boolean
  onAlterar: (p: Partial<ModeloProntuario>) => void
  onAlterarSecao: (i: number, p: Partial<SecaoModelo>) => void
  onMover: (de: number, para: number) => void
  onRemover: (i: number) => void
  onAdicionar: () => void
  onPadrao: () => void
}) {
  const [arrastando, setArrastando] = useState<number | null>(null)
  const [sobre, setSobre] = useState<number | null>(null)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="cfg-duas">
        <Field label="Nome do modelo">
          <Input aria-label="Nome do modelo" value={m.nome} placeholder="Ex.: Retorno de diabetes" onChange={e => onAlterar({ nome: e.target.value })} />
        </Field>
        <Field label="Especialidade">
          <Input aria-label="Especialidade" value={m.especialidade} list="mp-especialidades" placeholder="Ex.: Endocrinologia" onChange={e => onAlterar({ especialidade: e.target.value })} />
          <datalist id="mp-especialidades">
            {['Geral', 'Nutrição', 'Psicologia', ...ESPECIALIDADES_CFM].map(e => <option key={e} value={e} />)}
          </datalist>
        </Field>
      </div>

      <Switch checked={padrao} onChange={v => { if (v) onPadrao() }} label="Modelo padrão"
        descricao="Usado na nova consulta quando você ainda não escolheu outro." />

      <div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
          <h3 style={{ flex: 1, margin: 0, fontSize: 15, fontWeight: 600 }}>Seções</h3>
          <span className="cfg-apoio">Arraste ou use as setas para mudar a ordem</span>
        </div>

        {m.secoes.length === 0 && (
          <EmptyState icon={FileText} titulo="Nenhuma seção" descricao="Adicione as partes que o prontuário deve ter."
            />
        )}

        {m.secoes.map((s, i) => (
          <div key={s.id} className="mp-secao"
            draggable
            onDragStart={e => { setArrastando(i); e.dataTransfer.effectAllowed = 'move' }}
            onDragOver={e => { e.preventDefault(); if (sobre !== i) setSobre(i) }}
            onDragLeave={() => setSobre(x => (x === i ? null : x))}
            onDrop={e => { e.preventDefault(); if (arrastando != null) onMover(arrastando, i); setArrastando(null); setSobre(null) }}
            onDragEnd={() => { setArrastando(null); setSobre(null) }}
            style={{ borderColor: sobre === i && arrastando !== i ? T.brand.primary : undefined, opacity: arrastando === i ? 0.5 : 1 }}>
            <div className="mp-secao-top">
              <span className="mp-pega" title="Arrastar" style={{ cursor: 'grab', color: 'var(--texto-3)', display: 'grid' }}>
                <GripVertical size={16} strokeWidth={1.6} />
              </span>
              <Input aria-label={`Título da seção ${i + 1}`} value={s.titulo} placeholder="Título da seção" onChange={e => onAlterarSecao(i, { titulo: e.target.value })}
                style={{ flex: 1, minWidth: 0, fontWeight: 500 }} />
              <IconButton icon={ChevronUp} size={30} title="Subir" disabled={i === 0} onClick={() => onMover(i, i - 1)} style={{ opacity: i === 0 ? 0.35 : 1 }} />
              <IconButton icon={ChevronDown} size={30} title="Descer" disabled={i === m.secoes.length - 1} onClick={() => onMover(i, i + 1)} style={{ opacity: i === m.secoes.length - 1 ? 0.35 : 1 }} />
              <IconButton icon={Trash2} size={30} title="Remover seção" onClick={() => onRemover(i)} />
            </div>
            <Textarea aria-label={`Instrução para a IA na seção ${i + 1}`} value={s.instrucao} rows={2} placeholder="O que a IA deve escrever aqui (opcional)"
              onChange={e => onAlterarSecao(i, { instrucao: e.target.value })} style={{ resize: 'vertical' }} />
            <div className="mp-secao-meta">
              <Checkbox checked={s.obrigatoria} onChange={v => onAlterarSecao(i, { obrigatoria: v })} label="Obrigatória" />
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--texto-2)' }}>
                Entra no SOAP como
                <Select value={s.soap || ''} onChange={e => onAlterarSecao(i, { soap: (e.target.value || undefined) as CampoSoap | undefined })}
                  style={{ width: 'auto' }}>
                  {CAMPOS_SOAP.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </Select>
              </label>
            </div>
          </div>
        ))}

        <Button variant="secondary" icon={Plus} onClick={onAdicionar} style={{ marginTop: 16 }}>Adicionar seção</Button>
      </div>
    </div>
  )
}

// ── Prévia ──────────────────────────────────────────────────────────────────

function Previa({ m }: { m: ModeloProntuario }) {
  const secoes = m.secoes.filter(s => s.titulo.trim())
  if (!secoes.length) return <p className="cfg-apoio">Adicione seções para ver a prévia.</p>
  return (
    <div className="mp-previa">
      {secoes.map(s => (
        <div key={s.id}>
          <h3>{s.titulo}{!s.obrigatoria && <span> (opcional)</span>}</h3>
          <p>{s.instrucao || 'A IA preenche com o que for dito sobre este tema na consulta.'}</p>
        </div>
      ))}
    </div>
  )
}

function clonar(m: ModeloProntuario): ModeloProntuario {
  return { ...m, secoes: m.secoes.map(s => ({ ...s })) }
}
