'use client'
/** Pacientes: a lista da clínica com a última consulta, a próxima e o que cada um espera. */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronRight, Download, Ellipsis, SlidersHorizontal, SquareCheckBig, Trash2, Upload, UserPlus, Users } from '@/components/icones'
import { ImportarPacientes } from '@/components/ImportarPacientes'
import { AcoesDoCabecalho, Avatar, Badge, Button, Card, Checkbox, EmptyState, Field, IconButton, SearchInput, SegmentedControl } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { usePageHeader } from '@/components/shell/header-context'
import { EstiloGestao, Esqueleto, ItemSuspenso, Paginacao, Suspenso } from '@/components/pacientes/base'
import { calcularIdade, comTratamento, dataCurta, urlNovaConsulta } from '@/components/pacientes/formatos'
import { NovoPaciente } from '@/components/pacientes/NovoPaciente'
import { PreviaPaciente } from '@/components/pacientes/PreviaPaciente'
import { juntarMarcos, situacaoDoPaciente, type FiltroSituacao, type Marcos } from '@/components/pacientes/situacao'
import { registrarAcesso } from '@/lib/auditoria'
import { ehApoio, FILTRO_APOIO } from '@/lib/cargos'
import { normalizarConvenio } from '@/lib/convenios'
import { avisoDemo, comDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'
import { log } from '@/lib/logger'
import { primeiroNome } from '@/lib/nome'
import { supabase } from '@/lib/supabase'
import { marcosDemo, pacientesListaDemo } from './demo'

const POR_PAGINA = 13
const hojeSP = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** Lê tudo de mil em mil (limite do banco). A primeira página diz o total; as outras vêm juntas, cinco por vez. */
async function tudo(montar: (de: number, ate: number) => PromiseLike<{ data: any[] | null; error: any; count: number | null }>) {
  const ler = async (de: number) => { const r = await montar(de, de + 999); if (r.error) throw r.error; return r }
  const primeira = await ler(0), out: any[] = [...(primeira.data || [])]
  const faltam = Array.from({ length: Math.max(0, Math.ceil((primeira.count || 0) / 1000) - 1) }, (_, i) => (i + 1) * 1000)
  for (let i = 0; i < faltam.length; i += 5) for (const r of await Promise.all(faltam.slice(i, i + 5).map(ler))) out.push(...(r.data || []))
  return out
}

export default function Pacientes() {
  const router = useRouter()
  const [conta, setConta] = useState<any>(null)
  const [equipe, setEquipe] = useState(false) // dono ou apoio: trabalha com os pacientes de todos
  const [medicos, setMedicos] = useState<{ id: string; nome: string }[]>([])
  const [pacientes, setPacientes] = useState<any[] | null>(null)
  const [erro, setErro] = useState(false)
  const [marcos, setMarcos] = useState<Marcos | null>(null)
  const [demo, setDemo] = useState(false)
  const [busca, setBusca] = useState('')
  const [situacao, setSituacao] = useState<FiltroSituacao>('todos')
  const [sexo, setSexo] = useState('todos')
  const [convenio, setConvenio] = useState('todos')
  const [ordem, setOrdem] = useState<'nome' | 'recente'>('nome')
  const [pagina, setPagina] = useState(1)
  const [selecionando, setSelecionando] = useState(false)
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set())
  const [excluindo, setExcluindo] = useState(false)
  const [previa, setPrevia] = useState<string | null>(null)
  const [novo, setNovo] = useState(false)
  const [importar, setImportar] = useState(false)

  const carregar = useCallback(async () => {
    if (ehDemo()) { setPacientes(pacientesListaDemo()); setMarcos(marcosDemo()); return }
    setErro(false)
    try {
      // O servidor decide o escopo pela sessão (clínica inteira ou só o autônomo)
      const r = await fetch('/api/pacientes')
      if (!r.ok) throw new Error(String(r.status))
      setPacientes((await r.json()).pacientes || [])
    } catch (e) { log.error('Pacientes não carregaram', e); setErro(true) }
  }, [])

  // Datas de cada um. Se a agenda não responder, a lista aparece sem essas colunas.
  const carregarMarcos = useCallback(async (med: any) => {
    try {
      let ids: string[] = [med.id]
      if (med.clinica_id) {
        const { data, error } = await supabase.from('medicos').select('id').eq('clinica_id', med.clinica_id)
        if (error) throw error
        ids = (data || []).map((m: any) => m.id)
      }
      if (!ids.length) return
      const [ags, cons, rets] = await Promise.all([
        tudo((a, b) => supabase.from('agendamentos').select('paciente_id, data_hora, status', { count: 'exact' }).in('medico_id', ids).in('status', ['agendado', 'confirmado', 'realizado']).order('id').range(a, b)),
        tudo((a, b) => supabase.from('consultas').select('paciente_id, criado_em', { count: 'exact' }).in('medico_id', ids).order('id').range(a, b)),
        tudo((a, b) => supabase.from('retornos').select('paciente_id, data_prevista', { count: 'exact' }).in('medico_id', ids).in('status', ['pendente', 'lembrado']).order('id').range(a, b)).catch(() => []),
      ])
      setMarcos(juntarMarcos(ags, cons, rets))
    } catch (e) { log.error('Datas dos pacientes não carregaram', e) }
  }, [])

  useEffect(() => {
    // Vindo de Primeiros passos: já abre a importação
    const pediuImportar = new URLSearchParams(window.location.search).get('importar') === '1'
    if (ehDemo()) {
      setDemo(true); setConta(MEDICO_DEMO); setEquipe(true)
      setMedicos([{ id: MEDICO_DEMO.id, nome: MEDICO_DEMO.nome }, { id: 'demo-medico-2', nome: 'Marcos Vieira' }])
      carregar(); if (pediuImportar) setImportar(true)
      return
    }
    const ca = localStorage.getItem('clinica_admin')
    const m = ca || localStorage.getItem('medico')
    if (!m) { router.push('/login'); return }
    const med = JSON.parse(m)
    setConta(med); carregar(); carregarMarcos(med)
    if (pediuImportar) setImportar(true)
    if ((ca || ehApoio(med.cargo)) && med.clinica_id) {
      setEquipe(true)
      supabase.from('medicos').select('id, nome').eq('clinica_id', med.clinica_id).eq('ativo', true).not('cargo', 'in', FILTRO_APOIO).order('nome')
        .then(({ data, error }) => { if (error) log.error('Médicos da clínica não carregaram', error); setMedicos(data || []) })
    }
  }, [router, carregar, carregarMarcos])

  useEffect(() => { setPagina(1) }, [busca, sexo, convenio, ordem, situacao])

  const hoje = hojeSP()
  const lista = useMemo(() => (pacientes || []).map(p => ({
    ...p,
    // Só o administrador, o autônomo ou quem acompanha enxerga todas as consultas do paciente
    sit: marcos ? situacaoDoPaciente(p.id, marcos, hoje, demo || !conta?.clinica_id || (equipe && !ehApoio(conta?.cargo)) || p.medico_id === conta?.id) : null,
  })), [pacientes, marcos, hoje, demo, conta, equipe])

  usePageHeader('Pacientes', pacientes ? plural(pacientes.length, 'cadastrado', 'cadastrados') : undefined)
  if (!conta) return null

  const q = busca.trim().toLowerCase(), digitos = busca.replace(/\D/g, '')
  const filtrados = lista.filter(p =>
    (!q || (p.nome || '').toLowerCase().includes(q) || (p.telefone || '').includes(busca) || (digitos.length >= 3 && (p.telefone || '').replace(/\D/g, '').includes(digitos)))
    && (sexo === 'todos' || p.sexo === sexo)
    && (convenio === 'todos' || (normalizarConvenio(p.convenio) === 'Particular') === (convenio === 'particular'))
    && (situacao === 'todos' || p.sit?.grupo === situacao || (situacao === 'marcada' && !!marcos?.proxima[p.id])),
  ).sort((a, b) => ordem === 'nome' ? (a.nome || '').localeCompare(b.nome || '', 'pt-BR') : new Date(b.criado_em || 0).getTime() - new Date(a.criado_em || 0).getTime())

  const total = filtrados.length, pag = Math.min(pagina, Math.max(1, Math.ceil(total / POR_PAGINA)))
  const visiveis = filtrados.slice((pag - 1) * POR_PAGINA, pag * POR_PAGINA)
  const conta_ = (g: FiltroSituacao) => g === 'marcada' ? lista.filter(p => marcos?.proxima[p.id]).length : lista.filter(p => p.sit?.grupo === g).length
  const comMedico = !demo && equipe && medicos.length > 1
  const filtros = (sexo !== 'todos' ? 1 : 0) + (convenio !== 'todos' ? 1 : 0)
  const pPrevia = previa ? lista.find(p => p.id === previa) : null
  const abrir = (id: string) => router.push(comDemo('/pacientes/' + id))
  const marcar = (id: string) => setSelecionados(a => { const n = new Set(a); n.has(id) ? n.delete(id) : n.add(id); return n })
  const sairSelecao = () => { setSelecionando(false); setSelecionados(new Set()) }

  async function excluir(ids: string[], nome?: string) {
    if (!ids.length) return
    if (demo) { sairSelecao(); avisoDemo(); return }
    if (!(await confirmar({ titulo: nome ? `Excluir ${nome}?` : `Excluir ${plural(ids.length, 'paciente', 'pacientes')}?`, mensagem: 'As consultas e os agendamentos também são apagados. Não dá para desfazer.', confirmar: 'Excluir', perigo: true }))) return
    setExcluindo(true)
    ids.forEach(id => registrarAcesso({ acao: 'excluiu', recurso: 'paciente', recursoId: id, pacienteId: id, ...(nome ? { detalhes: { nome } } : {}), forcar: true }))
    const res = await Promise.all(ids.map(id => fetch('/api/pacientes?id=' + id, { method: 'DELETE' }).then(async r => ({ id, ok: r.ok, erro: r.ok ? '' : (await r.json().catch(() => ({}))).error }), () => ({ id, ok: false, erro: '' }))))
    const foram = new Set(res.filter(r => r.ok).map(r => r.id)), falhou = res.find(r => !r.ok)
    setPacientes(l => (l || []).filter(p => !foram.has(p.id)))
    if (foram.size) notificar(plural(foram.size, 'paciente excluído', 'pacientes excluídos'))
    if (falhou) notificar(falhou.erro || `${plural(ids.length - foram.size, 'paciente não foi excluído', 'pacientes não foram excluídos')}. Confira a conexão e tente de novo.`, 'erro')
    setPrevia(null); sairSelecao(); setExcluindo(false)
  }

  function exportar() {
    if (!pacientes?.length) { notificar('Ainda não há pacientes para exportar', 'erro'); return }
    if (!demo) registrarAcesso({ acao: 'exportou', recurso: 'paciente', detalhes: { quantidade: pacientes.length } })
    // Mesmas colunas do modelo de importação: exporta, edita no Excel e importa de volta
    const esc = (v: any) => { const s = v === null || v === undefined ? '' : String(v); return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s }
    const COLS: [string, string][] = [
      ['nome', 'nome'], ['cpf', 'cpf'], ['data_nascimento', 'data_nascimento'], ['telefone', 'telefone'], ['sexo', 'sexo'], ['email', 'email'],
      ['convenio', 'convenio'], ['carteirinha', 'nr_carteirinha'], ['alergias', 'alergias'], ['doencas', 'comorbidades'],
      ['medicamentos', 'medicamentos_uso'], ['endereco', 'endereco'], ['cidade', 'cidade'],
    ]
    const csv = COLS.map(c => c[0]).join(';') + '\n' + pacientes.map(p => COLS.map(([, campo]) => esc(p[campo])).join(';')).join('\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }))
    const a = document.createElement('a')
    a.href = url; a.download = `pacientes-${new Date().toISOString().slice(0, 10)}.csv`; a.click()
    URL.revokeObjectURL(url)
    notificar(plural(pacientes.length, 'paciente exportado', 'pacientes exportados'))
  }

  return (
    <div className="c360-pagina gc">
      <EstiloGestao />
      <AcoesDoCabecalho>
        <Button variant="secondary" icon={Upload} className="pac-btn-importar" onClick={() => setImportar(true)}>Importar planilha</Button>
        <Button icon={UserPlus} className="pac-btn-novo" aria-label="Novo paciente" onClick={() => setNovo(true)}><span className="pac-btn-novo-text">Novo paciente</span></Button>
      </AcoesDoCabecalho>

      <Card padding={0}>
        <div className="gc-barra">
          {marcos && (
            <div style={{ maxWidth: '100%', overflowX: 'auto' }}>
              <SegmentedControl<FiltroSituacao> value={situacao} onChange={setSituacao} options={[
                { value: 'todos', label: `Todos ${lista.length}` }, { value: 'marcada', label: `Com consulta marcada ${conta_('marcada')}` },
                { value: 'atrasado', label: `Retorno atrasado ${conta_('atrasado')}` }, { value: 'primeira', label: `Primeira vez ${conta_('primeira')}` },
              ]} />
            </div>
          )}
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, flex: '0 1 344px', minWidth: 'min(100%, 280px)' }}>
            <SearchInput value={busca} onChange={setBusca} placeholder="Buscar por nome ou telefone" style={{ flex: 1, minWidth: 0 }} />
            <Suspenso rotulo={filtros ? `Filtros, ${filtros} em uso` : 'Filtrar e ordenar'} icone={SlidersHorizontal} largura={300}>{() => (
              <div style={{ display: 'grid', gap: 14, padding: 8 }}>
                <Field label="Sexo"><SegmentedControl stretch value={sexo} onChange={setSexo} options={[{ value: 'todos', label: 'Todos' }, { value: 'Feminino', label: 'Feminino' }, { value: 'Masculino', label: 'Masculino' }]} /></Field>
                <Field label="Pagamento"><SegmentedControl stretch value={convenio} onChange={setConvenio} options={[{ value: 'todos', label: 'Todos' }, { value: 'convenio', label: 'Convênio' }, { value: 'particular', label: 'Particular' }]} /></Field>
                <Field label="Ordem"><SegmentedControl stretch value={ordem} onChange={setOrdem} options={[{ value: 'nome', label: 'Nome' }, { value: 'recente', label: 'Mais recentes' }]} /></Field>
                {filtros > 0 && <Button variant="ghost" size="sm" onClick={() => { setSexo('todos'); setConvenio('todos') }}>Limpar filtros</Button>}
              </div>
            )}</Suspenso>
            <Suspenso rotulo="Mais ações" icone={Ellipsis} largura={220}>{fechar => <>
              <span className="gc-so-celular"><ItemSuspenso icone={Upload} onClick={() => { fechar(); setImportar(true) }}>Importar planilha</ItemSuspenso></span>
              <ItemSuspenso icone={Download} onClick={() => { fechar(); exportar() }}>Exportar planilha</ItemSuspenso>
              <ItemSuspenso icone={SquareCheckBig} onClick={() => { fechar(); setSelecionando(true) }}>Selecionar vários</ItemSuspenso>
            </>}</Suspenso>
          </div>
        </div>

        {selecionando && (
          <div className="gc-barra" role="region" aria-label="Seleção" style={{ margin: '0 12px 12px', padding: '8px 12px', borderRadius: 12, background: 'var(--azul-suave)' }}>
            <span aria-live="polite" style={{ fontSize: 13.5, fontWeight: 500 }}>{selecionados.size ? plural(selecionados.size, 'selecionado', 'selecionados') : 'Marque os pacientes na lista'}</span>
            <button type="button" className="gc-link" onClick={() => setSelecionados(new Set(filtrados.map(p => p.id)))}>Marcar os {total}</button>
            <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
              <Button variant="secondary" size="sm" onClick={sairSelecao}>Cancelar</Button>
              <Button variant="dangerSolid" size="sm" icon={Trash2} disabled={!selecionados.size || excluindo} onClick={() => excluir(Array.from(selecionados))}>{excluindo ? 'Excluindo…' : 'Excluir'}</Button>
            </span>
          </div>
        )}

        {erro ? (
          <EmptyState icon={Users} titulo="A lista não carregou" descricao="Confira a conexão com a internet e tente de novo." acao={<Button variant="secondary" onClick={carregar}>Tentar de novo</Button>} />
        ) : !pacientes ? <Esqueleto linhas={8} /> : !visiveis.length ? (
          pacientes.length
            ? <EmptyState icon={Users} titulo="Ninguém encontrado" descricao="Tente outro nome, outra aba ou limpe os filtros." acao={<Button variant="secondary" onClick={() => { setBusca(''); setSexo('todos'); setConvenio('todos'); setSituacao('todos') }}>Ver todos</Button>} />
            : <EmptyState icon={Users} titulo="Nenhum paciente ainda" descricao="Cadastre a primeira pessoa ou traga a sua planilha." acao={<Button variant="secondary" icon={Upload} onClick={() => setImportar(true)}>Importar planilha</Button>} />
        ) : (
          <div className="gc-rolagem">
            <table className="gc-tabela">
              <thead><tr>
                {selecionando && <th style={{ width: 28 }} aria-label="Marcar" />}
                <th>Nome</th><th className="so-largo">Idade</th><th className="so-largo">Convênio</th><th className="so-grande">Telefone</th>
                {marcos && <><th className="so-largo">Última consulta</th><th className="so-largo">Próxima</th></>}
                {comMedico && <th className="so-grande">Médico</th>}
                {marcos ? <th>Situação</th> : <th className="so-largo">Cadastro</th>}
                <th className="some-celular" aria-label="Resumo" style={{ width: 36 }} />
              </tr></thead>
              <tbody>{visiveis.map(p => {
                const anos = calcularIdade(p.data_nascimento), marcado = selecionados.has(p.id)
                return (
                  <tr key={p.id} data-ativa={marcado || undefined} style={{ cursor: 'pointer' }} onClick={() => selecionando ? marcar(p.id) : setPrevia(p.id)}>
                    {selecionando && <td onClick={e => e.stopPropagation()}><Checkbox checked={marcado} onChange={() => marcar(p.id)} rotulo={`Marcar ${p.nome}`} /></td>}
                    <td>
                      <button type="button" className="gc-pessoa" onClick={e => { e.stopPropagation(); selecionando ? marcar(p.id) : abrir(p.id) }} aria-pressed={selecionando ? marcado : undefined}>
                        <Avatar nome={p.nome || '?'} src={p.foto_url} size={30} />
                        <span><span className="nome">{p.nome}</span><span className="sub gc-so-celular">{[anos !== null && `${anos} anos`, normalizarConvenio(p.convenio)].filter(Boolean).join(', ')}</span></span>
                      </button>
                    </td>
                    <td className="so-largo">{anos !== null ? `${anos} anos` : ''}</td>
                    <td className="so-largo">{normalizarConvenio(p.convenio)}</td>
                    <td className="so-grande">{p.telefone}</td>
                    {marcos && <><td className="so-largo">{dataCurta(marcos.ultima[p.id])}</td><td className="so-largo">{dataCurta(marcos.proxima[p.id])}</td></>}
                    {comMedico && <td className="so-grande">{p.medico?.nome ? comTratamento(primeiroNome(p.medico.nome)) : ''}</td>}
                    {marcos ? <td><Badge tone={p.sit.tom} dot>{p.sit.texto}</Badge></td> : <td className="so-largo">{dataCurta(p.criado_em)}</td>}
                    <td className="some-celular"><IconButton icon={ChevronRight} size={30} aria-label={`Resumo de ${p.nome}`} onClick={e => { e.stopPropagation(); setPrevia(p.id) }} /></td>
                  </tr>
                )
              })}</tbody>
            </table>
          </div>
        )}
        {!!visiveis.length && <Paginacao pagina={pag} porPagina={POR_PAGINA} total={total} onMudar={setPagina} />}
      </Card>

      {pPrevia && <PreviaPaciente p={pPrevia} podeAtender={!ehApoio(conta.cargo)} onFechar={() => setPrevia(null)} onAbrir={() => abrir(pPrevia.id)} onConsulta={() => router.push(comDemo(urlNovaConsulta(pPrevia)))} onExcluir={() => excluir([pPrevia.id], pPrevia.nome)} />}
      {novo && <NovoPaciente medicoId={equipe ? '' : conta.id} medicos={equipe ? medicos : []} demo={demo} onFechar={() => setNovo(false)} onCriado={id => router.push(`/pacientes/${id}`)} />}
      <ImportarPacientes aberto={importar} onFechar={() => setImportar(false)} onImportado={() => { carregar(); carregarMarcos(conta) }} medicoId={conta.id || ''} clinicaId={conta.clinica_id || ''} />
    </div>
  )
}
