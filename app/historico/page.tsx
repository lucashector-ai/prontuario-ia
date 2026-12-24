'use client'
/**
 * Consultas e prontuários: a lista e, ao lado, a consulta aberta.
 *   ?assinar=1   abre só os prontuários que faltam revisar e assinar (o Início aponta para cá)
 *   rascunho: edita e assina aqui mesmo · assinado: só leitura · registros antigos: como sempre foram
 */
import { FILTRO_APOIO } from '@/lib/cargos'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, CircleAlert, ClipboardList, Download, FileText, LockKeyhole, Pencil, Plus, SearchX, Trash2, Users } from '@/components/icones'
import { AcoesDoCabecalho, Badge, Button, Card, EmptyState, IconButton, SearchInput, Tabs } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { usePageHeader } from '@/components/shell/header-context'
import { ProntuarioCard } from '@/components/ProntuarioCard'
import CardAgendarRetorno from '@/components/retornos/CardAgendarRetorno'
import { BotaoGerarGuia } from '@/components/tiss/BotaoGerarGuia'
import ConversaConsulta from '@/components/ia/ConversaConsulta'
import { SeloAssinatura, seguirComRascunho } from '@/components/consulta/assinatura'
import { consultasDoDemo } from '@/components/consulta/demo'
import { useConsulta } from '@/components/consulta/useConsulta'
import { abrirFicha } from '@/lib/atendimento/cliente'
import { registrarAcesso } from '@/lib/auditoria'
import { avisoDemo, comDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'
import { supabase } from '@/lib/supabase'

type Filtro = 'todas' | 'assinar' | 'presencial' | 'tele'
const ehTele = (c: any) => !!(c.meet_link || c.sala_id)
const nomeDe = (c: any) => c.pacientes?.nome || 'Sem paciente'
const curta = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', ...(new Date(iso).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }).replace(/\./g, '')
const longa = (iso: string) => { const t = new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }); return t[0].toUpperCase() + t.slice(1) }
const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function Historico() {
  const router = useRouter()
  const [medico, setMedico] = useState<any>(null)
  const [consultas, setConsultas] = useState<any[] | null>(null)
  const [falhou, setFalhou] = useState(false)
  const [nomes, setNomes] = useState<Record<string, string>>({})
  const [aberta, setAberta] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todas')
  usePageHeader('Consultas e prontuários', 'Tudo o que já foi atendido')

  const carregar = useCallback(async (med: any, admin: boolean) => {
    setFalhou(false); setConsultas(null)
    try {
      let ids = [med.id]
      if (admin && med.clinica_id) {
        // Dono da clínica: consultas de todos os médicos (inclusive de quem já saiu, só para o nome)
        const { data, error: semMedicos } = await supabase.from('medicos').select('id, nome, ativo').eq('clinica_id', med.clinica_id).not('cargo', 'in', FILTRO_APOIO)
        if (semMedicos) throw semMedicos
        const ativos = (data || []).filter((m: any) => m.ativo).map((m: any) => m.id)
        if (ativos.length) ids = ativos
        setNomes(Object.fromEntries((data || []).map((m: any) => [m.id, m.nome])))
      }
      const { data, error } = await supabase.from('consultas').select('*, pacientes(id, nome, convenio)').in('medico_id', ids).order('criado_em', { ascending: false })
      if (error) throw error
      setConsultas(data || [])
    } catch { setFalhou(true); setConsultas([]) }
  }, [])
  const [recarga, setRecarga] = useState(0)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('assinar') === '1') setFiltro('assinar')
    if (ehDemo()) { setMedico(MEDICO_DEMO); setConsultas(consultasDoDemo()); return }
    const admin = localStorage.getItem('clinica_admin'), m = admin || localStorage.getItem('medico')
    if (!m) { router.push('/login'); return }
    const med = JSON.parse(m)
    setMedico(med); carregar(med, !!admin)
  }, [router, carregar, recarga])

  const filtrar = (f: Filtro) => {
    setFiltro(f); setAberta(null)
    const u = new URL(window.location.href)
    f === 'assinar' ? u.searchParams.set('assinar', '1') : u.searchParams.delete('assinar')
    window.history.replaceState(null, '', u)
  }
  const todas = useMemo(() => consultas || [], [consultas])
  const paraAssinar = todas.filter(c => c.assinatura === 'rascunho').length
  const filtradas = useMemo(() => {
    const b = plano(busca.trim())
    return todas.filter(c => {
      if (filtro === 'assinar' && c.assinatura !== 'rascunho') return false
      if (filtro === 'tele' && !ehTele(c)) return false
      if (filtro === 'presencial' && ehTele(c)) return false
      return !b || plano([c.subjetivo, c.avaliacao, c.plano, c.pacientes?.nome, ...(Array.isArray(c.cids) ? c.cids.flatMap((x: any) => [x?.codigo, x?.descricao]) : [])].filter(Boolean).join(' ')).includes(b)
    })
  }, [todas, filtro, busca])

  const abrir = (c: any) => {
    setAberta(c.id)
    registrarAcesso({ acao: 'visualizou', recurso: 'prontuario', recursoId: c.id, pacienteId: c.paciente_id || null })
  }
  const mudou = useCallback((id: string, novo: Record<string, any>) => setConsultas(l => (l || []).map(c => c.id === id ? { ...c, ...novo } : c)), [])
  const assinou = (c: any) => {
    const seguinte = filtro === 'assinar' ? filtradas.find(x => x.id !== c.id) : null
    notificar(`Prontuário assinado${c.pacientes?.nome ? `, ${nomeDe(c)}` : ''}`)
    if (filtro === 'assinar') seguinte ? abrir(seguinte) : setAberta(null)
  }
  const excluir = async (c: any) => {
    if (!(await confirmar({ titulo: 'Excluir esta consulta?', mensagem: 'O prontuário, a prescrição e os anexos dela serão apagados. Essa ação não pode ser desfeita.', confirmar: 'Excluir', perigo: true }))) return
    if (ehDemo()) { avisoDemo('Demonstração: nada foi excluído.'); return }
    const { error } = await supabase.from('consultas').delete().eq('id', c.id)
    if (error) { notificar('A consulta não foi excluída. Confira a conexão e tente de novo.', 'erro'); return }
    setConsultas(l => (l || []).filter(x => x.id !== c.id)); setAberta(null)
    notificar('Consulta excluída')
  }
  const atual = todas.find(c => c.id === aberta) || null

  return (
    <div className="c360-pagina hs" data-aberta={!!atual || undefined}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="hs-barra">
        <Tabs style={{ marginBottom: 0 }} ativa={filtro} onChange={f => filtrar(f as Filtro)} tabs={[{ id: 'todas', label: 'Todas' }, { id: 'assinar', label: paraAssinar ? `Para assinar, ${paraAssinar}` : 'Para assinar' }, { id: 'presencial', label: 'Presenciais' }, { id: 'tele', label: 'Teleconsultas' }]} />
        <SearchInput value={busca} onChange={setBusca} placeholder="Paciente, CID, sintoma ou conduta" style={{ flex: '1 1 240px', maxWidth: 360 }} />
      </div>

      <div className="hs-grade">
        <Card padding={0} className="hs-lista">
          <p className="hs-conta" aria-live="polite">{consultas === null ? 'Carregando as consultas' : filtro === 'assinar' ? (filtradas.length === 1 ? '1 prontuário para assinar' : `${filtradas.length} prontuários para assinar`) : filtradas.length === 1 ? '1 consulta' : `${filtradas.length} consultas`}</p>
          {consultas === null ? <div style={{ display: 'grid', gap: 10, padding: '4px 16px 16px' }}>{[0, 1, 2, 3].map(i => <div key={i} className="c360-skel" style={{ height: 52, borderRadius: 10 }} />)}</div>
            : falhou ? <EmptyState icon={CircleAlert} titulo="As consultas não carregaram" descricao="Confira a conexão e tente de novo." acao={<Button variant="secondary" onClick={() => setRecarga(n => n + 1)}>Tentar de novo</Button>} />
            : filtradas.length === 0 ? (
              filtro === 'assinar' && !busca ? <EmptyState icon={FileText} titulo="Tudo assinado" descricao="Quando a IA escrever um prontuário, ele espera aqui até ser revisado." />
                : todas.length === 0 ? <EmptyState icon={FileText} titulo="Nenhuma consulta ainda" descricao="As consultas gravadas aparecem aqui." acao={<Button variant="secondary" icon={Plus} onClick={() => router.push(comDemo('/nova-consulta'))}>Nova consulta</Button>} />
                : <EmptyState icon={SearchX} titulo="Nada encontrado" descricao="Busque por outro termo ou troque o filtro." />
            ) : <ul>{filtradas.map(c => (
              <li key={c.id}>
                <button type="button" aria-current={c.id === aberta || undefined} onClick={() => abrir(c)}>
                  <span className="hs-nome"><b>{nomeDe(c)}</b><time dateTime={c.criado_em}>{curta(c.criado_em)}</time></span>
                  <span className="hs-resumo">{c.avaliacao || c.subjetivo || 'Sem avaliação escrita'}</span>
                  {(c.assinatura === 'rascunho' || ehTele(c) || nomes[c.medico_id]) && <span className="hs-meta">{c.assinatura === 'rascunho' && <SeloAssinatura assinatura="rascunho" curto />}<span>{[ehTele(c) ? 'Teleconsulta' : null, nomes[c.medico_id]].filter(Boolean).join(', ')}</span></span>}
                </button>
              </li>
            ))}</ul>}
        </Card>

        <div className="hs-detalhe">
          {atual && medico ? <Detalhe key={atual.id} linha={atual} medico={medico} nomeMedico={nomes[atual.medico_id]} onMudou={mudou} onAssinou={() => assinou(atual)} onExcluir={() => excluir(atual)} onVoltar={() => setAberta(null)} />
            : <Card padding={0}><div className="hs-vazio"><EmptyState icon={ClipboardList} titulo={filtro === 'assinar' && filtradas.length ? 'Escolha um prontuário para revisar' : 'Escolha uma consulta'} descricao={filtro === 'assinar' && filtradas.length ? 'Leia, corrija o que precisar e assine.' : 'O prontuário, a prescrição e a transcrição abrem aqui.'} /></div></Card>}
        </div>
      </div>
    </div>
  )
}

function Detalhe({ linha, medico, nomeMedico, onMudou, onAssinou, onExcluir, onVoltar }: {
  linha: any; medico: any; nomeMedico?: string
  onMudou: (id: string, novo: Record<string, any>) => void; onAssinou: () => void; onExcluir: () => void; onVoltar: () => void
}) {
  const router = useRouter()
  const [original] = useState(linha)
  const c = useConsulta({ medicoId: linha.medico_id, pacienteId: linha.paciente_id })
  const [aba, setAba] = useState('pront')
  const [editando, setEditando] = useState(false)       // registros antigos pedem um clique para editar
  const { abrir } = c
  useEffect(() => { abrir(original) }, [abrir, original])

  const rascunho = c.assinatura === 'rascunho', assinado = c.assinatura === 'assinado', antigo = !rascunho && !assinado
  const p = c.prontuario
  // A lista acompanha o que já foi salvo
  useEffect(() => {
    if (!p || c.editado || c.salvando) return
    onMudou(original.id, { subjetivo: p.subjetivo, objetivo: p.objetivo, avaliacao: p.avaliacao, plano: p.plano, secoes: p.secoes, assinatura: c.assinatura, assinado_em: c.assinadoEm })
  }, [p, c.editado, c.salvando, c.assinatura, c.assinadoEm, original.id, onMudou])
  // Saiu com mudanças por salvar: o rascunho se grava sozinho, e a lista já fica com o texto novo
  const aoSair = useRef<() => void>(() => {})
  aoSair.current = () => { if (p && rascunho && c.editado) onMudou(original.id, { subjetivo: p.subjetivo, objetivo: p.objetivo, avaliacao: p.avaliacao, plano: p.plano, secoes: p.secoes }) }
  useEffect(() => () => aoSair.current(), [])

  const compartilhar = async () => {
    const v = !linha.compartilhada
    if (ehDemo()) { onMudou(linha.id, { compartilhada: v }); avisoDemo(); return }
    const { error } = await supabase.from('consultas').update({ compartilhada: v }).eq('id', linha.id)
    if (error) { notificar('Não foi possível mudar o compartilhamento agora.', 'erro'); return }
    onMudou(linha.id, { compartilhada: v })
    notificar(v ? 'Consulta compartilhada com os médicos da clínica' : 'Consulta voltou a ser só sua')
  }
  const pdf = async () => {
    if (!(await seguirComRascunho(c.assinatura, 'abrir o PDF'))) return
    if (ehDemo()) { avisoDemo('Demonstração: o PDF não é gerado com dados de exemplo.'); return }
    if (c.editado && !(await c.salvar())) { notificar('Salve as mudanças antes de gerar o PDF.', 'erro'); return }
    registrarAcesso({ acao: 'exportou', recurso: 'prontuario', recursoId: linha.id, pacienteId: linha.paciente_id || null, detalhes: { formato: 'prontuario' } })
    if (!window.open(`/api/pdf-prontuario?consulta_id=${linha.id}&medico_id=${linha.medico_id}`, '_blank')) notificar('O navegador bloqueou a nova janela. Libere pop-ups para este site.', 'erro')
  }
  const assinar = async () => { if (await c.assinar()) { onMudou(linha.id, { assinatura: 'assinado', assinado_em: new Date().toISOString() }); onAssinou() } }
  const salvarAntigo = async () => { if (await c.salvar()) { setEditando(false); notificar('Alterações salvas') } }

  if (!p) return <div className="c360-skel" style={{ height: 420, borderRadius: 16 }} />
  const receita = String(p.receita || '').trim(), conversa = c.transcricao.trim()
  const escreve = rascunho || (antigo && editando)

  return (
    <div className="hs-pilha">
      <AcoesDoCabecalho>
        {rascunho && c.podeAssinar && <Button icon={FileText} onClick={assinar} disabled={c.assinando}>{c.assinando ? 'Assinando…' : 'Assinar'}</Button>}
        {antigo && editando && <><Button variant="secondary" onClick={() => { setEditando(false); abrir(linha) }} disabled={c.salvando}>Cancelar</Button><Button onClick={salvarAntigo} disabled={c.salvando || !c.editado}>{c.salvando ? 'Salvando…' : 'Salvar alterações'}</Button></>}
      </AcoesDoCabecalho>
      <Card padding={0}>
        <header className="hs-topo">
          <button type="button" className="hs-voltar" onClick={onVoltar}><ArrowLeft size={16} aria-hidden />Todas as consultas</button>
          <div className="hs-quem">
            <h2>{linha.paciente_id ? <button type="button" onClick={() => abrirFicha(linha.paciente_id)} title="Abrir a ficha">{nomeDe(linha)}</button> : nomeDe(linha)}</h2>
            <p>{[longa(linha.criado_em), ehTele(linha) ? 'teleconsulta' : null, nomeMedico].filter(Boolean).join(', ')}</p>
          </div>
          <div className="hs-acoes">
            {linha.medico_id === medico.id && (
              <Button size="sm" variant="ghost" icon={linha.compartilhada ? Users : LockKeyhole} onClick={compartilhar}
                title={linha.compartilhada ? 'Os médicos da clínica podem ler esta consulta. Clique para voltar a ser só sua.' : 'Só você lê esta consulta. Clique para os médicos da clínica também lerem.'}>{linha.compartilhada ? 'Compartilhada' : 'Só minha'}</Button>
            )}
            {antigo && !editando && <IconButton icon={Pencil} title="Editar" aria-label="Editar" onClick={() => { setAba('pront'); setEditando(true) }} />}
            <IconButton icon={Download} title="Abrir em PDF" aria-label="Abrir em PDF" onClick={pdf} />
            <IconButton icon={Trash2} tone="danger" title="Excluir consulta" aria-label="Excluir consulta" onClick={onExcluir} />
          </div>
        </header>
        {(rascunho || assinado) && (
          <div className="hs-situacao">
            <SeloAssinatura assinatura={c.assinatura} em={c.assinadoEm} />
            {rascunho && <span aria-live="polite">{c.salvando ? 'Salvando…' : c.falhou ? '' : c.editado ? 'Mudanças por salvar' : 'Salvo'}</span>}
            {rascunho && !c.podeAssinar && <span>Só {nomeMedico || 'o médico que atendeu'} pode assinar</span>}
          </div>
        )}
        {c.falhou && <p className="hs-erro" role="alert"><CircleAlert size={17} aria-hidden /><span>{c.falhou}</span><Button size="sm" variant="secondary" onClick={() => c.salvar()} disabled={c.salvando}>Salvar de novo</Button></p>}
        <div className="hs-abas"><Tabs style={{ marginBottom: 0 }} ativa={aba} onChange={setAba} tabs={[{ id: 'pront', label: 'Prontuário' }, ...(receita ? [{ id: 'rx', label: 'Remédios ditos' }] : []), ...(conversa ? [{ id: 'tx', label: 'Transcrição' }] : [])]} /></div>
        <div className="hs-miolo">
          {aba === 'pront' && <ProntuarioCard prontuario={p} onEditar={escreve ? c.editar : undefined} onEditarSecao={escreve ? c.editarSecao : undefined} />}
          {aba === 'rx' && <p className="hs-texto">{receita}</p>}
          {aba === 'tx' && <div style={{ padding: '18px 0' }}><ConversaConsulta texto={conversa} compacto /></div>}
        </div>
      </Card>
      <div className="hs-seguir">
        <Button variant="secondary" icon={ClipboardList} onClick={() => router.push(comDemo(`/nova-consulta?consulta_id=${linha.id}&documentos=1`))}>Receita, exames e atestado</Button>
        <BotaoGerarGuia consultaId={linha.id} size="md" pacienteConvenio={linha.pacientes?.convenio} />
      </div>
      {linha.paciente_id && <CardAgendarRetorno pacienteId={linha.paciente_id} pacienteNome={linha.pacientes?.nome || null} medicoId={linha.medico_id || medico.id} consultaId={linha.id} plano={original.plano} avaliacao={original.avaliacao} />}
    </div>
  )
}

const CSS = `
.hs { display: grid; grid-template-columns: minmax(0,1fr); gap: 16px; }
.hs-barra { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; min-width: 0; } .hs-barra > .c360-abas { max-width: 100%; overflow-x: auto; scrollbar-width: none; }
.hs-grade { display: grid; grid-template-columns: 340px minmax(0,1fr); gap: 16px; align-items: start; }
.hs-lista { overflow: hidden; } .hs-lista ul { list-style: none; margin: 0; padding: 0; max-height: calc(100vh - 236px); min-height: 240px; overflow-y: auto; scrollbar-width: thin; }
.hs-conta { margin: 0; padding: 14px 16px 10px; font-size: 13px; color: var(--texto-3); }
.hs-lista li { border-top: 1px solid var(--linha); }
.hs-lista li > button { display: block; width: 100%; padding: 11px 16px; border: 0; background: none; font: inherit; color: var(--texto); text-align: left; cursor: pointer; } .hs-lista li > button:hover { background: var(--apagado); } .hs-lista li > button[aria-current] { background: var(--azul-suave); } .hs-lista li > button:focus-visible { outline-offset: -2px; }
.hs-nome { display: flex; gap: 10px; align-items: baseline; } .hs-nome b { flex: 1; min-width: 0; font-size: 14px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .hs-nome time { font-size: 13px; color: var(--texto-3); white-space: nowrap; font-variant-numeric: tabular-nums; }
.hs-resumo { display: block; margin-top: 2px; font-size: 13px; color: var(--texto-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hs-meta { display: flex; flex-wrap: wrap; gap: 2px 12px; margin-top: 4px; font-size: 13px; color: var(--texto-3); }
.hs-detalhe { min-width: 0; } .hs-vazio { min-height: 380px; display: grid; place-items: center; }
.hs-pilha { display: grid; grid-template-columns: minmax(0,1fr); gap: 16px; }
.hs-topo { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 8px 16px; padding: 18px 24px 0; }
.hs-quem { flex: 1 1 240px; min-width: 0; } .hs-quem h2 { margin: 0; font-size: 19px; font-weight: 600; letter-spacing: -.015em; line-height: 1.35; } .hs-quem h2 button { padding: 0; border: 0; background: none; font: inherit; letter-spacing: inherit; color: inherit; text-align: left; cursor: pointer; } .hs-quem h2 button:hover { text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 1px; } .hs-quem p { margin: 2px 0 0; font-size: 13.5px; line-height: 1.5; color: var(--texto-3); }
.hs-acoes { display: flex; align-items: center; gap: 4px; }
.hs-voltar { display: none; align-items: center; gap: 6px; flex-basis: 100%; min-height: 40px; padding: 0; border: 0; background: none; font: inherit; font-size: 13.5px; font-weight: 500; color: var(--azul-texto); cursor: pointer; }
.hs-situacao { display: flex; flex-wrap: wrap; gap: 4px 16px; padding: 10px 24px 0; font-size: 13px; color: var(--texto-3); }
.hs-erro { display: flex; align-items: center; gap: 10px; margin: 0; padding: 12px 24px 0; font-size: 13.5px; line-height: 1.5; color: var(--erro); } .hs-erro > span { flex: 1; } .hs-erro > svg { flex: none; }
.hs-abas { padding: 14px 24px 0 16px; } .hs-miolo { padding: 0 24px 8px; } .hs-texto { margin: 18px 0; font-size: 14px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.hs-seguir { display: flex; flex-wrap: wrap; gap: 8px; }
@media (max-width: 1000px) { .hs-grade { grid-template-columns: minmax(0,1fr); } .hs[data-aberta] .hs-lista, .hs[data-aberta] .hs-barra, .hs:not([data-aberta]) .hs-detalhe { display: none; } .hs-voltar { display: inline-flex; } .hs-lista ul { max-height: none; } }
@media (max-width: 640px) { .hs-topo, .hs-situacao, .hs-miolo { padding-inline: 16px; } }
`
