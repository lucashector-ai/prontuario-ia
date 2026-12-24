'use client'
/** Formulários: os modelos da clínica, a prévia de como o paciente vê e os envios com as respostas. */
import { lerTudo } from '@/lib/ler-tudo'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ClipboardList, Pencil, Plus, Send, Trash2 } from '@/components/icones'
import ModalEnviarFormulario from '@/components/formularios/ModalEnviarFormulario'
import { PreviaFormulario } from '@/components/formularios/PreviaFormulario'
import { Esqueleto, EstiloGestao } from '@/components/pacientes/base'
import { EscolherPaciente, type PacienteLeve } from '@/components/pacientes/EscolherPaciente'
import { usePageHeader } from '@/components/shell/header-context'
import { AcoesDoCabecalho, Button, Card, Drawer, EmptyState, Icon, Modal, SearchInput, Tabs } from '@/components/ui'
import { confirmar, notificar } from '@/components/ui/dialogos'
import { avisoDemo, CLINICA_DEMO, comDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'
import { PACIENTES_DEMO } from '@/lib/demo-dados'
import { deletarTemplate, listarTemplatesClinica } from '@/lib/formularios/templates'
import type { Template } from '@/lib/formularios/types'
import { supabase } from '@/lib/supabase'
import { respondidosDemo, TEMPLATES_DEMO } from './demo'
import ListaEnvios from './ListaEnvios'
import ModalNovoTemplate from './ModalNovoTemplate'
import { normalizarBusca, TIPOS_FORMULARIO, tipoDoTemplate, type TipoFormulario } from './tipos'

type Auth = { clinicaId: string | null; medicoId?: string; carregando: boolean }
const perguntas = (t: Template) => Array.isArray(t.campos) ? t.campos : []

export default function FormulariosPage() {
  const router = useRouter()
  usePageHeader('Formulários', 'O paciente responde pelo celular')
  const [auth, setAuth] = useState<Auth>({ clinicaId: null, carregando: true })
  const [templates, setTemplates] = useState<Template[]>([])
  const [respondidos, setRespondidos] = useState<Record<string, number> | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [busca, setBusca] = useState('')
  const [tipo, setTipo] = useState<'Todos' | TipoFormulario>('Todos')
  const [aba, setAba] = useState<'modelos' | 'envios'>('modelos')
  const [novo, setNovo] = useState(false)
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const [gaveta, setGaveta] = useState(false)
  const [enviar, setEnviar] = useState<{ template: Template; paciente: PacienteLeve | null } | null>(null)

  const carregar = useCallback(async (clinicaId: string) => {
    setCarregando(true)
    try {
      setTemplates(await listarTemplatesClinica(clinicaId))
      const respostas = await lerTudo((a, b) => supabase.from('formularios_envios').select('template_id', { count: 'exact' }).eq('clinica_id', clinicaId).eq('status', 'preenchido').order('id').range(a, b)).catch(() => null)
      if (respostas) setRespondidos(respostas.reduce((m: Record<string, number>, e: any) => { m[e.template_id] = (m[e.template_id] || 0) + 1; return m }, {}))
    } finally { setCarregando(false) }
  }, [])

  useEffect(() => {
    if (ehDemo()) {
      setAuth({ clinicaId: CLINICA_DEMO.id, medicoId: MEDICO_DEMO.id, carregando: false })
      setTemplates(TEMPLATES_DEMO); setRespondidos(respondidosDemo()); setCarregando(false)
      return
    }
    try {
      const m = JSON.parse(localStorage.getItem('medico') || 'null'), a = JSON.parse(localStorage.getItem('clinica_admin') || 'null')
      if (!m && !a) { router.replace('/login'); return }
      const clinicaId = (m || a).clinica_id || null
      setAuth({ clinicaId, medicoId: m?.id, carregando: false })
      if (clinicaId) carregar(clinicaId); else setCarregando(false)
    } catch { router.replace('/login') }
  }, [router, carregar])

  async function excluir(t: Template) {
    if (!(await confirmar({ titulo: `Excluir "${t.nome}"?`, mensagem: 'O formulário sai da lista e não dá para desfazer.', confirmar: 'Excluir', perigo: true }))) return
    if (ehDemo()) { avisoDemo('Demonstração: nada foi excluído.'); return }
    const { erro } = await deletarTemplate(t.id)
    if (erro) { notificar(erro, 'erro'); return }
    notificar('Formulário excluído'); setEscolhido(null); setGaveta(false)
    if (auth.clinicaId) carregar(auth.clinicaId)
  }

  const q = normalizarBusca(busca.trim())
  const visiveis = useMemo(() => templates.filter(t => (tipo === 'Todos' || tipoDoTemplate(t) === tipo) && (!q || normalizarBusca(`${t.nome} ${t.especialidade || ''}`).includes(q))), [templates, tipo, q])
  const presentes = TIPOS_FORMULARIO.filter(k => templates.some(t => tipoDoTemplate(t) === k))
  const atual = visiveis.find(t => t.id === escolhido) || visiveis[0]
  // O último formulário do tipo escolhido saiu: as abas somem, então volta para todos
  useEffect(() => { if (tipo !== 'Todos' && !templates.some(t => tipoDoTemplate(t) === tipo)) setTipo('Todos') }, [templates, tipo])
  const abrir = (t: Template) => { setEscolhido(t.id); if (window.innerWidth <= 1100) setGaveta(true) }

  const acoes = (t: Template) => <>
    <Button variant="secondary" block icon={Send} onClick={() => { setGaveta(false); setEnviar({ template: t, paciente: null }) }}>Enviar a um paciente</Button>
    <div style={{ display: 'flex', gap: 8, width: '100%' }}>
      <Button variant="secondary" icon={Pencil} style={{ flex: 1 }} onClick={() => router.push(comDemo('/formularios/' + t.id))}>Editar</Button>
      <Button variant="danger" icon={Trash2} style={{ flex: 1 }} onClick={() => excluir(t)}>Excluir</Button>
    </div>
  </>

  return (
    <div className="c360-pagina gc">
      <EstiloGestao /><style dangerouslySetInnerHTML={{ __html: '.form-duas { display: grid; grid-template-columns: minmax(0,1fr) 340px; gap: 16px; align-items: start; } @media (max-width: 1100px) { .form-duas { grid-template-columns: minmax(0,1fr); } .form-previa { display: none; } }' }} />
      <AcoesDoCabecalho><Button icon={Plus} disabled={!auth.clinicaId} onClick={() => setNovo(true)}>Novo formulário</Button></AcoesDoCabecalho>
      <Tabs style={{ marginBottom: 0, justifySelf: 'start' }} ativa={aba} onChange={id => setAba(id as typeof aba)} tabs={[{ id: 'modelos', label: 'Formulários' }, { id: 'envios', label: 'Enviados' }]} />

      {aba === 'envios' ? (auth.clinicaId && <ListaEnvios clinicaId={auth.clinicaId} />)
        : carregando ? <Card padding={0}><div style={{ paddingTop: 16 }}><Esqueleto linhas={5} /></div></Card>
          : !templates.length ? <Card><EmptyState icon={ClipboardList} titulo="Nenhum formulário ainda" descricao="Crie o primeiro do zero ou a partir de um modelo pronto. O paciente responde antes da consulta." /></Card> : (
            <div className="form-duas">
              <Card padding={0}>
                <div className="gc-barra">
                  {presentes.length > 1 && <div className="gc-filtros"><Tabs style={{ marginBottom: 0 }} ativa={tipo} onChange={t => setTipo(t as typeof tipo)} tabs={[{ id: 'Todos', label: `Todos ${templates.length}` }, ...presentes.map(k => ({ id: k, label: `${k} ${templates.filter(t => tipoDoTemplate(t) === k).length}` }))]} /></div>}
                  <SearchInput value={busca} onChange={setBusca} placeholder="Buscar formulário" style={{ flex: '1 1 200px', maxWidth: 260, marginLeft: 'auto' }} />
                </div>
                {!visiveis.length ? <EmptyState icon={ClipboardList} titulo="Nada encontrado" descricao="Tente outro nome ou outro tipo." /> : (
                  <div className="gc-rolagem"><table className="gc-tabela">
                    <thead><tr><th>Formulário</th><th className="num">Perguntas</th>{respondidos && <th className="num so-largo">Respostas</th>}<th className="so-largo" style={{ paddingLeft: 24 }}>Criado em</th></tr></thead>
                    <tbody>{visiveis.map(t => (
                      <tr key={t.id} data-ativa={atual?.id === t.id || undefined} onClick={() => abrir(t)} style={{ cursor: 'pointer' }}>
                        <td style={{ whiteSpace: 'normal', paddingTop: 6, paddingBottom: 6 }}><button type="button" className="gc-pessoa" aria-pressed={atual?.id === t.id}><Icon icon={ClipboardList} size={18} color="var(--icone)" style={{ flexShrink: 0 }} /><span><span className="nome">{t.nome}</span>{(t.descricao || t.especialidade) && <span className="sub">{t.descricao || t.especialidade}</span>}</span></button></td>
                        <td className="num">{perguntas(t).length}</td>{respondidos && <td className="num so-largo">{respondidos[t.id] || 0}</td>}
                        <td className="so-largo" style={{ paddingLeft: 24 }}>{t.criado_em ? new Date(t.criado_em).toLocaleDateString('pt-BR') : ''}</td>
                      </tr>
                    ))}</tbody>
                  </table></div>
                )}
              </Card>
              {atual && <Card className="form-previa"><div style={{ display: 'grid', gap: 12 }}><h2 className="gc-h2">Como o paciente vê</h2><PreviaFormulario nome={atual.nome} campos={perguntas(atual)} max={4} />{acoes(atual)}</div></Card>}
            </div>
          )}

      {gaveta && atual && <Drawer titulo="Como o paciente vê" onClose={() => setGaveta(false)}><div style={{ display: 'grid', gap: 12 }}>{acoes(atual)}<PreviaFormulario nome={atual.nome} campos={perguntas(atual)} /></div></Drawer>}
      {novo && auth.clinicaId && <ModalNovoTemplate clinicaId={auth.clinicaId} onFechar={() => setNovo(false)} onCriado={id => { setNovo(false); router.push(comDemo('/formularios/' + id)) }} />}
      {enviar && auth.clinicaId && (enviar.paciente
        ? <ModalEnviarFormulario clinicaId={auth.clinicaId} medicoId={auth.medicoId} templateId={enviar.template.id} paciente={enviar.paciente} onFechar={() => setEnviar(null)} />
        : <QuemRecebe nome={enviar.template.nome} onFechar={() => setEnviar(null)} onEscolher={p => setEnviar(e => e && { ...e, paciente: p })} />)}
    </div>
  )
}

function QuemRecebe({ nome, onFechar, onEscolher }: { nome: string; onFechar: () => void; onEscolher: (p: PacienteLeve) => void }) {
  const [pacientes, setPacientes] = useState<PacienteLeve[] | null>(null)
  useEffect(() => {
    if (ehDemo()) { setPacientes(PACIENTES_DEMO); return }
    fetch('/api/pacientes').then(r => { if (!r.ok) throw new Error(); return r.json() }).then(j => setPacientes(j.pacientes || [])).catch(() => { setPacientes([]); notificar('A lista de pacientes não carregou. Tente de novo.', 'erro') })
  }, [])
  return (
    <Modal titulo="Para quem?" largura={480} onClose={onFechar}>
      <p className="gc-apoio" style={{ marginBottom: 12 }}>{nome}</p>
      <EscolherPaciente pacientes={pacientes} valor={null} onEscolher={p => p && onEscolher(p)} />
    </Modal>
  )
}
