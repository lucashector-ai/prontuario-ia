'use client'
import { log } from '@/lib/logger'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { EspecialidadeSelect } from '@/components/EspecialidadeSelect'
import { CamposPessoaisMedico } from '@/components/CamposPessoaisMedico'
import { tokens } from '@/lib/design-tokens'
import { UserPlus, Ellipsis, Pencil, Power, RotateCcw, Trash2, Check } from '@/components/icones'
import type { LucideIcon } from '@/components/icones'
import { ehApoio, NOME_CARGO } from '@/lib/cargos'
import { copiarTexto } from '@/lib/copiar'
import { AtendentesChat } from '@/components/equipe/AtendentesChat'
import { avisoDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'
import { EQUIPE_DEMO } from '@/components/minha-clinica/demo'
import { Tabs, EmptyState, Button, Avatar, Badge, Field, Input, Select, Modal, ModalAcoes, SegmentedControl, IconButton, Icon } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { usePageHeader } from '@/components/shell/header-context'
import { EsqueletoConfig, Painel, PaginaConfig } from '@/components/configuracoes/base'

const T = tokens
const FORM_VAZIO = { nome: '', email: '', crm: '', especialidade: '', cpf: '', data_nascimento: '', cor: tokens.brand.primary as string, comissao_tipo: 'sem' as 'sem' | 'percentual' | 'fixo_consulta' | 'fixo_mensal', comissao_valor: '', comissao_base: 'receita' as 'receita' | 'lucro' }

const PALETA_CORES = [
  tokens.brand.primary, tokens.status.infoStrong, tokens.status.successHover, tokens.status.warningAlt, tokens.external.instagramPink,
  tokens.status.infoCyan, tokens.external.purpleViolet, tokens.status.dangerCrimson, tokens.accent.limeStrong, tokens.status.infoTeal,
]

export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <Admin />
    </Suspense>
  )
}

function Admin() {
  const router = useRouter()
  const toast = (texto: string, tipo?: 'error') => notificar(texto, tipo ? 'erro' : 'ok')
  usePageHeader('Equipe e acessos')
  const [medico, setMedico] = useState<any>(null)
  const [medicos, setMedicos] = useState<any[]>([])
  const [stats, setStats] = useState<Record<string, any>>({})
  const [kpis, setKpis] = useState({ totalPacientes: 0, consultasMes: 0, consultasTotal: 0 })
  const [carregando, setCarregando] = useState(true)

  const [aba, setAba] = useState<'medicos' | 'recepcionistas' | 'atendentes'>('medicos')
  const [modalNovoTipo, setModalNovoTipo] = useState<'medico' | 'recepcionista' | 'enfermagem' | null>(null)
  const [modalEditar, setModalEditar] = useState<any>(null)
  const [modalExcluir, setModalExcluir] = useState<any>(null)
  const [senhaGerada, setSenhaGerada] = useState<{ pessoa: any; senha: string; tipo: 'medico' | 'recepcionista' | 'enfermagem'; convite?: string } | null>(null)
  const [linkCopiado, setLinkCopiado] = useState(false)
  const [senhaCopiada, setSenhaCopiada] = useState(false)

  const [form, setForm] = useState({ ...FORM_VAZIO })
  const [formEditar, setFormEditar] = useState({ nome: '', email: '', crm: '', especialidade: '', cpf: '', data_nascimento: '', cargo: 'medico', comissao_tipo: 'sem' as 'sem' | 'percentual' | 'fixo_consulta' | 'fixo_mensal', comissao_valor: '', comissao_base: 'receita' as 'receita' | 'lucro' })
  const [salvando, setSalvando] = useState(false)
  const [menuAberto, setMenuAberto] = useState<string | null>(null)

  useEffect(() => {
    if (ehDemo()) {
      // Demonstração: equipe fictícia, números de exemplo
      setMedico(MEDICO_DEMO)
      setMedicos(EQUIPE_DEMO)
      setStats({
        'demo-medico': { consultas: 1842, consultasMes: 168, pacientes: 712 },
        'demo-medico-2': { consultas: 1210, consultasMes: 141, pacientes: 398 },
        'demo-medico-3': { consultas: 455, consultasMes: 103, pacientes: 174 },
      })
      setKpis({ totalPacientes: 1284, consultasMes: 412, consultasTotal: 3507 })
      setCarregando(false)
      return
    }
    const ca = localStorage.getItem('clinica_admin')
    if (ca) {
      const admin = JSON.parse(ca)
      setMedico({ ...admin, cargo: 'admin' })
      carregarDados(admin.clinica_id)
      return
    }
    const m = localStorage.getItem('medico')
    if (!m) { router.push('/login'); return }
    const med = JSON.parse(m)
    if (med.cargo !== 'admin') { router.push('/dashboard'); return }
    setMedico(med)
    carregarDados(med.clinica_id)
  }, [router])

  // Abre já na aba/modal certos quando vem do onboarding (?add= / ?tab=)
  const searchParams = useSearchParams()
  useEffect(() => {
    const add = searchParams.get('add')
    const tab = searchParams.get('tab')
    if (add === 'medico') { setAba('medicos'); setModalNovoTipo('medico') }
    else if (add === 'recepcionista') { setAba('recepcionistas'); setModalNovoTipo('recepcionista') }
    else if (tab === 'recepcionistas') setAba('recepcionistas')
    else if (tab === 'medicos') setAba('medicos')
    else if (tab === 'atendentes') setAba('atendentes')
  }, [searchParams])

  const carregarDados = async (clinicaId: string) => {
    setCarregando(true)
    try {
      const { data: meds } = await supabase
        .from('medicos')
        .select('id, nome, email, crm, especialidade, ativo, criado_em, cargo, foto_url, clinica_id')
        .eq('clinica_id', clinicaId)
        .order('criado_em')

      const lista = meds || []
      setMedicos(lista)

      const statsMap: Record<string, any> = {}
      let totalConsultas = 0
      let totalConsultasMes = 0
      let totalPacientes = 0
      const inicioMes = new Date()
      inicioMes.setDate(1)
      inicioMes.setHours(0, 0, 0, 0)

      await Promise.all(lista.filter(m => !ehApoio(m.cargo)).map(async (m: any) => {
        try {
          const [{ count: consultas }, { count: consultasMes }, { count: pacientes }] = await Promise.all([
            supabase.from('consultas').select('*', { count: 'exact', head: true }).eq('medico_id', m.id),
            supabase.from('consultas').select('*', { count: 'exact', head: true }).eq('medico_id', m.id).gte('criado_em', inicioMes.toISOString()),
            supabase.from('pacientes').select('*', { count: 'exact', head: true }).eq('medico_id', m.id),
          ])
          statsMap[m.id] = {
            consultas: consultas || 0,
            consultasMes: consultasMes || 0,
            pacientes: pacientes || 0,
          }
          totalConsultas += consultas || 0
          totalConsultasMes += consultasMes || 0
          totalPacientes += pacientes || 0
        } catch (e) {
          statsMap[m.id] = { consultas: 0, consultasMes: 0, pacientes: 0 }
        }
      }))

      setStats(statsMap)
      setKpis({ totalPacientes, consultasMes: totalConsultasMes, consultasTotal: totalConsultas })
    } catch (e) {
      log.error('Erro:', e)
    } finally {
      setCarregando(false)
    }
  }

  const handleCriar = async () => {
    if (!form.nome || !form.email) { toast('Preencha o nome e o e-mail.', 'error'); return }
    if (ehDemo()) {
      setMedicos(prev => [...prev, { id: 'demo-novo-' + Date.now(), nome: form.nome, email: form.email, crm: form.crm || null, especialidade: form.especialidade || null, cargo: modalNovoTipo, ativo: true, criado_em: new Date().toISOString(), foto_url: null }])
      setModalNovoTipo(null); setForm({ ...FORM_VAZIO }); avisoDemo('Demonstração: nenhum convite foi enviado e nada foi gravado.'); return
    }
    if (modalNovoTipo === 'medico') {
      const cpfDigits = form.cpf.replace(/\D/g, '')
      if (cpfDigits && cpfDigits.length !== 11) { toast('O CPF está incompleto. São 11 dígitos, ou deixe em branco.', 'error'); return }
    }
    setSalvando(true)
    try {
      const payload: any = {
        nome: form.nome,
        email: form.email,
        clinica_id: medico.clinica_id,
        cargo: modalNovoTipo,
      }
      if (modalNovoTipo === 'medico') {
        payload.crm = form.crm
        payload.especialidade = form.especialidade
        payload.cpf = form.cpf.replace(/\D/g, '')
        payload.data_nascimento = form.data_nascimento
        payload.cor = form.cor
        payload.comissao_tipo = form.comissao_tipo || 'sem'
        payload.comissao_valor = form.comissao_valor ? parseFloat(form.comissao_valor.replace(',', '.')) : null
        payload.comissao_base = form.comissao_base || 'receita'
      }

      const res = await fetch('/api/medicos', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (data.medico && data.senha_provisoria_gerada) {
        const tipoSalvo = modalNovoTipo!
        setModalNovoTipo(null)
        setForm({ ...FORM_VAZIO })
        setSenhaGerada({ pessoa: data.medico, senha: data.senha_provisoria_gerada, tipo: tipoSalvo, convite: data.convite_token ? `${window.location.origin}/convite/${data.convite_token}` : undefined })
        await carregarDados(medico.clinica_id)
      } else throw new Error(data.error || 'Não foi possível cadastrar. Tente de novo.')
    } catch (e: any) { toast(e.message, 'error') }
    finally { setSalvando(false) }
  }

  const handleEditar = async () => {
    if (!modalEditar) return
    if (ehDemo()) { setMedicos(prev => prev.map(m => m.id === modalEditar.id ? { ...m, ...formEditar } : m)); setModalEditar(null); avisoDemo(); return }
    setSalvando(true)
    try {
      const res = await fetch(`/api/medicos/${modalEditar.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
        ...formEditar,
        cpf: formEditar.cpf ? formEditar.cpf.replace(/\D/g, '') : null,
        comissao_valor: formEditar.comissao_valor ? parseFloat(formEditar.comissao_valor.replace(',', '.')) : null,
        data_nascimento: formEditar.data_nascimento || null,
      }),
      })
      const data = await res.json()
      if (data.medico) {
        setMedicos(prev => prev.map(m => m.id === modalEditar.id ? { ...m, ...formEditar } : m))
        setModalEditar(null)
        toast(`Dados de ${formEditar.nome || modalEditar.nome || 'membro'} atualizados`)
      } else throw new Error(data.error)
    } catch (e: any) { toast(e.message, 'error') }
    finally { setSalvando(false) }
  }

  const handleExcluir = async () => {
    if (!modalExcluir) return
    if (ehDemo()) { setMedicos(prev => prev.filter(m => m.id !== modalExcluir.id)); setModalExcluir(null); avisoDemo(); return }
    setSalvando(true)
    try {
      const res = await fetch(`/api/medicos/${modalExcluir.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (data.ok) {
        setMedicos(prev => prev.filter(m => m.id !== modalExcluir.id))
        setModalExcluir(null)
        toast(`${modalExcluir.nome || 'Membro'} removido da equipe`)
      } else throw new Error(data.error)
    } catch (e: any) { toast(e.message, 'error') }
    finally { setSalvando(false) }
  }

  const toggleAtivo = async (id: string, ativo: boolean) => {
    if (ehDemo()) { setMedicos(prev => prev.map(m => m.id === id ? { ...m, ativo: !ativo } : m)); avisoDemo(); return }
    const r = await fetch(`/api/medicos/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ativo: !ativo }) }).catch(() => null)
    if (!r?.ok) { toast('Não foi possível mudar o acesso. Confira a conexão e tente de novo.', 'error'); return }
    setMedicos(prev => prev.map(m => m.id === id ? { ...m, ativo: !ativo } : m))
    const nomeMembro = medicos.find(m => m.id === id)?.nome || 'membro'
    toast(ativo ? `Acesso de ${nomeMembro} desativado` : `Acesso de ${nomeMembro} reativado`)
  }

  const abrirEditar = (m: any) => {
    setFormEditar({
      nome: m.nome || '', email: m.email || '',
      crm: m.crm || '', especialidade: m.especialidade || '',
      cpf: m.cpf || '',
      data_nascimento: m.data_nascimento || '',
      cargo: m.cargo || 'medico',
      comissao_tipo: m.comissao_tipo || 'sem',
      comissao_valor: m.comissao_valor ? String(m.comissao_valor).replace('.', ',') : '',
      comissao_base: m.comissao_base || 'receita',
    })
    setModalEditar(m)
  }

  const marcarCopiada = (ok: boolean) => { if (ok) { setSenhaCopiada(true); setTimeout(() => setSenhaCopiada(false), 2000) } }
  const copiarSenha = () => {
    if (!senhaGerada) return
    copiarTexto(senhaGerada.senha, 'Senha copiada').then(marcarCopiada)
  }

  const copiarCredenciais = () => {
    if (!senhaGerada) return
    const label = NOME_CARGO[senhaGerada.tipo] || 'Médico'
    const texto = `Acesso ao Clinical 360 (${label}): ${senhaGerada.pessoa.nome}\nE-mail: ${senhaGerada.pessoa.email}\nSenha provisória: ${senhaGerada.senha}\n\nNo primeiro login você vai precisar trocar a senha.`
    copiarTexto(texto, 'Dados de acesso copiados').then(marcarCopiada)
  }

  if (!medico) return null

  const fmt = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })

  const listaMedicos = medicos.filter(m => !ehApoio(m.cargo))
  const listaRecepcionistas = medicos.filter(m => ehApoio(m.cargo))

  const listaAtual = aba === 'medicos' ? listaMedicos : listaRecepcionistas
  const n = (v: number) => (v || 0).toLocaleString('pt-BR')
  const resumo = carregando ? 'Quem trabalha na clínica e o que cada pessoa acessa.'
    : `${n(listaMedicos.filter(m => m.ativo).length)} médicos ativos e ${n(listaRecepcionistas.filter(m => m.ativo).length)} na recepção e enfermagem. No mês, ${n(kpis.consultasMes)} consultas. No cadastro, ${n(kpis.totalPacientes)} pacientes.`

  const abrirNovo = (tipo: 'medico' | 'recepcionista' | 'enfermagem') => {
    setModalNovoTipo(tipo)
    setForm({ ...FORM_VAZIO })
  }
  const tipoDaAba = aba === 'medicos' ? 'medico' : 'recepcionista'

  const linha = (m: any) => {
    const proprio = m.id === medico.id
    const s = stats[m.id] || { consultas: 0, consultasMes: 0, pacientes: 0 }
    const acoes: Array<{ icon: LucideIcon; label: string; danger?: boolean; onClick: () => void }> = [
      { icon: Pencil, label: 'Editar', onClick: () => abrirEditar(m) },
      ...(!proprio ? [
        { icon: m.ativo ? Power : RotateCcw, label: m.ativo ? 'Desativar acesso' : 'Reativar acesso', onClick: () => toggleAtivo(m.id, m.ativo) },
        { icon: Trash2, label: 'Excluir', danger: true, onClick: () => setModalExcluir(m) },
      ] : []),
    ]
    return (
      <tr key={m.id} style={{ height: 58 }}>
        <td>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Avatar nome={(m.nome || '').replace(/^Dra?\.\s*/, '')} src={m.foto_url} size={32} />
            <span style={{ minWidth: 0 }}>
              <span className="nome" style={m.ativo ? undefined : { color: 'var(--texto-3)' }}>{m.nome}{proprio ? ' (você)' : ''}</span>
              <small style={{ overflowWrap: 'anywhere' }}>{aba === 'medicos' ? [m.especialidade || 'Sem especialidade', m.crm && 'CRM ' + m.crm].filter(Boolean).join(', ') : m.email}</small>
            </span>
          </div>
        </td>
        <td className="so-largo">{NOME_CARGO[m.cargo] || 'Médico'}</td>
        {aba === 'medicos' && <>
          <td className="num so-largo">{n(s.pacientes)}</td>
          <td className="num so-largo">{n(s.consultasMes)}</td>
          <td className="num so-largo">{n(s.consultas)}</td>
        </>}
        <td className="adm-sit">{m.ativo ? <Badge tone="success" dot>Ativo</Badge> : <Badge dot>Inativo</Badge>}</td>
        <td className="fim">
          <div style={{ position: 'relative', display: 'inline-block' }}>
            <IconButton icon={Ellipsis} size={32} aria-label={`Ações de ${m.nome}`} aria-expanded={menuAberto === m.id} active={menuAberto === m.id}
              onClick={() => setMenuAberto(menuAberto === m.id ? null : m.id)} />
            {menuAberto === m.id && (
              <>
                <div onClick={() => setMenuAberto(null)} style={{ position: 'fixed', inset: 0, zIndex: 40 }} />
                <div className="adm-menu" role="menu" onKeyDown={e => { if (e.key === 'Escape') setMenuAberto(null) }}>
                  {acoes.map(a => (
                    <button key={a.label} type="button" role="menuitem" style={a.danger ? { color: 'var(--erro)' } : undefined} onClick={() => { setMenuAberto(null); a.onClick() }}>
                      <Icon icon={a.icon} size={16} />{a.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </td>
      </tr>
    )
  }

  return (
    <PaginaConfig>
      <style dangerouslySetInnerHTML={{ __html: `
        .adm-sit { padding-left: 24px !important; }
        .adm-menu { position: absolute; top: calc(100% + 6px); right: 0; width: 200px; z-index: 50; padding: 6px; background: #fff; border: 1px solid ${T.border.default}; border-radius: 12px; box-shadow: ${T.shadow.lg}; }
        .adm-menu button { width: 100%; display: flex; align-items: center; gap: 10px; min-height: 36px; padding: 0 10px; border: 0; border-radius: 8px; background: none; font: inherit; font-size: 13.5px; color: var(--texto); text-align: left; cursor: pointer; }
        .adm-menu button:hover { background: var(--passar); }
        .adm-chat { margin: 0 -18px; } .adm-chat > div { border-top: 0 !important; }
        .adm-form { display: flex; flex-direction: column; gap: 14px; }
        .adm-senha { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--linha); font-size: 13.5px; }
        .adm-senha > span { flex: 1; min-width: 0; overflow-wrap: anywhere; } .adm-senha small { display: block; font-size: 13px; color: var(--texto-3); }
        @media (max-width: 760px) { .adm-chat { margin: 0 -16px; } .adm-sit { padding-left: 8px !important; } }
      ` }} />
      <Painel largo titulo="Equipe e acessos" descricao={resumo}
        acao={aba !== 'atendentes' && <Button icon={UserPlus} onClick={() => abrirNovo(tipoDaAba)}>Adicionar pessoa</Button>}>
        <div style={{ overflowX: 'auto', scrollbarWidth: 'none' }}>
          <Tabs style={{ marginBottom: 0 }} ativa={aba} onChange={id => setAba(id as typeof aba)} tabs={[
            { id: 'medicos', label: `Médicos ${carregando ? '' : listaMedicos.length}` },
            { id: 'recepcionistas', label: `Recepção e enfermagem ${carregando ? '' : listaRecepcionistas.length}` },
            { id: 'atendentes', label: 'Atendentes de mensagens' },
          ]} />
        </div>
        {aba === 'atendentes' ? <div className="adm-chat"><AtendentesChat medicos={listaMedicos} /></div>
          : carregando ? <EsqueletoConfig linhas={3} />
          : listaAtual.length === 0 ? (
            <EmptyState icon={UserPlus} titulo={aba === 'medicos' ? 'Nenhum médico cadastrado' : 'Ninguém na recepção ou enfermagem'}
              descricao={aba === 'medicos'
                ? 'Cada médico recebe um acesso próprio, com agenda e prontuários.'
                : 'A recepção cuida da agenda, das chegadas e dos retornos. A enfermagem faz a triagem. Nenhuma das duas lê o prontuário.'} />
          ) : (
            <table className="cfg-tab">
              <thead><tr>
                <th>Nome</th><th className="so-largo">Função</th>
                {aba === 'medicos' && <><th className="num so-largo">Pacientes</th><th className="num so-largo">Consultas no mês</th><th className="num so-largo">Total</th></>}
                <th className="adm-sit">Acesso</th><th />
              </tr></thead>
              <tbody>{listaAtual.map(linha)}</tbody>
            </table>
          )}
      </Painel>

      {/* Modal Adicionar membro (médico ou recepcionista) */}
      {modalNovoTipo && (
        <Modal titulo="Adicionar pessoa" onClose={() => setModalNovoTipo(null)} largura={500}>
          <div className="adm-form">
            <Field label="Função">
              <SegmentedControl
                value={modalNovoTipo}
                onChange={(v) => setModalNovoTipo(v)}
                options={[{ value: 'medico', label: 'Médico' }, { value: 'recepcionista', label: 'Recepção' }, { value: 'enfermagem', label: 'Enfermagem' }]}
              />
              <span className="cfg-apoio">
                {modalNovoTipo === 'medico'
                  ? 'Agenda própria, prontuários, prescrições e exames.'
                  : modalNovoTipo === 'enfermagem' ? 'Triagem, sinais vitais e classificação de risco. Não lê o prontuário.'
                  : 'Agenda, chegadas, senhas, retornos e WhatsApp. Não lê o prontuário.'}
              </span>
            </Field>
            <Field label="Nome completo">
              <Input aria-label="Nome completo" value={form.nome} onChange={e => setForm(p => ({ ...p, nome: e.target.value }))}
                placeholder={modalNovoTipo === 'medico' ? 'Dr. João Silva' : 'Maria Santos'} />
            </Field>
            <Field label="E-mail">
              <Input aria-label="E-mail" type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                placeholder="nome@clinica.com" />
            </Field>
            {modalNovoTipo === 'medico' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
                <Field label="CRM">
                  <Input aria-label="CRM" value={form.crm} onChange={e => setForm(p => ({ ...p, crm: e.target.value }))} placeholder="CRM/SP 123456" />
                </Field>
                <Field label="Especialidade">
                  <div className="cfg-esp"><EspecialidadeSelect value={form.especialidade} onChange={v => setForm(p => ({ ...p, especialidade: v }))} /></div>
                </Field>
              </div>
            )}
            {modalNovoTipo === 'medico' && (
              <CamposPessoaisMedico
                cpf={form.cpf}
                data_nascimento={form.data_nascimento}
                onChange={(campo, valor) => setForm(p => ({ ...p, [campo]: valor }))}
              />
            )}
            {modalNovoTipo === 'medico' && (
              <Field label="Cor na agenda" hint="Aparece nas consultas deste médico na agenda.">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {PALETA_CORES.map(cor => {
                    const selecionada = form.cor === cor
                    return (
                      <button
                        key={cor}
                        type="button"
                        onClick={() => setForm(p => ({ ...p, cor }))}
                        title={cor}
                        aria-label={`Cor ${cor}`}
                        style={{
                          width: 30, height: 30, borderRadius: '50%', flexShrink: 0, padding: 0,
                          background: cor, cursor: 'pointer', border: 'none', color: '#fff',
                          boxShadow: selecionada ? `0 0 0 2px #fff, 0 0 0 4px ${cor}` : 'none',
                          transition: 'box-shadow .15s', display: 'grid', placeItems: 'center',
                        }}
                      >
                        {selecionada && <Check size={15} strokeWidth={2.4} />}
                      </button>
                    )
                  })}
                </div>
              </Field>
            )}
            <p className="cfg-apoio">
              Uma senha provisória será gerada. No primeiro login, {modalNovoTipo === 'medico' ? 'o médico' : 'a pessoa'} precisa criar uma senha própria.
            </p>
          </div>
          {modalNovoTipo === 'medico' && <CamposComissao form={form} setForm={setForm} />}
          <ModalAcoes>
            <Button variant="secondary" onClick={() => setModalNovoTipo(null)}>Cancelar</Button>
            <Button onClick={handleCriar} disabled={salvando}>
              {salvando ? 'Cadastrando' : 'Cadastrar'}
            </Button>
          </ModalAcoes>
        </Modal>
      )}

      {/* Modal Editar */}
      {modalEditar && (
        <Modal titulo={`Editar ${modalEditar.nome}`} onClose={() => setModalEditar(null)} largura={480}>
          <div className="adm-form">
            <Field label="Nome completo">
              <Input aria-label="Nome completo" value={formEditar.nome} onChange={e => setFormEditar(p => ({ ...p, nome: e.target.value }))} />
            </Field>
            <Field label="E-mail">
              <Input aria-label="E-mail" value={formEditar.email} onChange={e => setFormEditar(p => ({ ...p, email: e.target.value }))} />
            </Field>
            {!ehApoio(modalEditar.cargo) && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
                <Field label="CRM">
                  <Input aria-label="CRM" value={formEditar.crm} onChange={e => setFormEditar(p => ({ ...p, crm: e.target.value }))} />
                </Field>
                <Field label="Especialidade">
                  <div className="cfg-esp"><EspecialidadeSelect value={formEditar.especialidade} onChange={v => setFormEditar(p => ({ ...p, especialidade: v }))} /></div>
                </Field>
              </div>
            )}
            <Field label="Função">
              <Select aria-label="Função" value={formEditar.cargo} onChange={e => setFormEditar(p => ({ ...p, cargo: e.target.value }))}>
                <option value="medico">Médico</option>
                <option value="recepcionista">Recepção</option>
                <option value="enfermagem">Enfermagem</option>
                <option value="admin">Administrador</option>
              </Select>
            </Field>
            {modalEditar?.cargo === 'medico' && (
              <CamposPessoaisMedico
                cpf={formEditar.cpf}
                data_nascimento={formEditar.data_nascimento}
                onChange={(campo, valor) => setFormEditar(p => ({ ...p, [campo]: valor }))}
              />
            )}
          </div>
          {modalEditar.criado_em && <p className="cfg-apoio" style={{ marginTop: 14 }}>Na equipe desde {fmt(modalEditar.criado_em)}.</p>}
          {modalEditar?.cargo === 'medico' && <CamposComissao form={formEditar} setForm={setFormEditar} />}
          <ModalAcoes>
            <Button variant="secondary" onClick={() => setModalEditar(null)}>Cancelar</Button>
            <Button onClick={handleEditar} disabled={salvando}>{salvando ? 'Salvando' : 'Salvar'}</Button>
          </ModalAcoes>
        </Modal>
      )}

      {/* Modal Excluir */}
      {modalExcluir && (
        <Modal titulo={`Excluir ${modalExcluir.nome}?`} onClose={() => setModalExcluir(null)} largura={420}>
          <p style={{ fontSize: 13.5, color: T.text.secondary, margin: 0, lineHeight: 1.55 }}>
            O acesso e o cadastro desta pessoa são apagados de vez. Se for algo temporário, desative o acesso.
          </p>
          <ModalAcoes>
            <Button variant="secondary" onClick={() => setModalExcluir(null)}>Cancelar</Button>
            <Button variant="dangerSolid" onClick={handleExcluir} disabled={salvando}>
              {salvando ? 'Excluindo' : 'Excluir'}
            </Button>
          </ModalAcoes>
        </Modal>
      )}

      {/* Modal de senha gerada — só fecha pelo botão "Pronto" */}
      {senhaGerada && (
        <Modal onClose={() => {}} largura={480}>
          <h2 style={{ fontSize: 17, fontWeight: 600, letterSpacing: '-.022em', margin: '0 0 6px' }}>Cadastro feito</h2>
          <p style={{ fontSize: 13.5, color: 'var(--texto-2)', margin: '0 0 14px', lineHeight: 1.55 }}>
            {senhaGerada.convite ? <>Mande o convite para {senhaGerada.pessoa.nome}. Pelo link a pessoa cria a própria senha e já entra. O link vale 7 dias.</> : <>Passe o e-mail e a senha provisória para {senhaGerada.pessoa.nome}. No primeiro acesso a pessoa troca a senha.</>}
          </p>
          {senhaGerada.convite && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
              <Input readOnly aria-label="Link de convite" value={senhaGerada.convite} onFocus={e => e.currentTarget.select()} />
              <div className="cfg-acoes">
                <Button variant="secondary" onClick={() => { copiarTexto(senhaGerada.convite!, 'Link copiado', 'O navegador não deixou copiar. Selecione o link e copie.').then(ok => { if (ok) { setLinkCopiado(true); setTimeout(() => setLinkCopiado(false), 2000) } }) }}>{linkCopiado ? 'Copiado' : 'Copiar link'}</Button>
                <Button variant="secondary" onClick={() => window.open('https://wa.me/?text=' + encodeURIComponent(`Olá, ${senhaGerada.pessoa.nome?.split(' ')[0] || ''}. Este é o seu convite para o Clinical 360. Crie sua senha por aqui: ${senhaGerada.convite}`), '_blank')}>Enviar pelo WhatsApp</Button>
              </div>
              <p className="cfg-apoio">Se preferir, passe o e-mail e a senha provisória. No primeiro acesso a pessoa troca a senha.</p>
            </div>
          )}
          <div style={{ borderTop: '1px solid var(--linha)' }}>
            <div className="adm-senha"><span><small>E-mail</small>{senhaGerada.pessoa.email}</span></div>
            <div className="adm-senha"><span><small>Senha provisória</small>{senhaGerada.senha}</span><Button size="sm" variant="secondary" onClick={copiarSenha}>{senhaCopiada ? 'Copiado' : 'Copiar'}</Button></div>
          </div>
          <p style={{ margin: '14px 0 0', fontSize: 13.5, color: 'var(--atencao)' }}>Esta senha só aparece agora. Copie antes de fechar.</p>
          <ModalAcoes>
            <Button variant="secondary" onClick={copiarCredenciais}>Copiar e-mail e senha</Button>
            <Button onClick={() => { setSenhaGerada(null); setSenhaCopiada(false) }}>Concluir</Button>
          </ModalAcoes>
        </Modal>
      )}

    </PaginaConfig>
  )
}

/** Comissão do médico (cadastro e edição). */
function CamposComissao({ form, setForm }: any) {
  const tipo = form.comissao_tipo || 'sem'
  const base = form.comissao_base || 'receita'
  return (
    <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--linha)', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Field label="Comissão">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
          {[
            { v: 'sem', l: 'Sem comissão' },
            { v: 'percentual', l: 'Percentual' },
            { v: 'fixo_consulta', l: 'Valor por consulta' },
            { v: 'fixo_mensal', l: 'Valor fixo por mês' },
          ].map(o => {
            const sel = tipo === o.v
            return (
              <button key={o.v} type="button" aria-pressed={sel} onClick={() => setForm((f: any) => ({ ...f, comissao_tipo: o.v }))} style={{
                height: 36, borderRadius: 10, fontFamily: 'inherit', cursor: 'pointer',
                border: `1px solid ${sel ? T.brand.primary : T.border.default}`,
                background: sel ? 'var(--azul-suave)' : '#fff',
                color: sel ? 'var(--azul-texto)' : 'var(--texto)',
                fontSize: 13.5, fontWeight: 500,
              }}>{o.l}</button>
            )
          })}
        </div>
      </Field>

      {tipo !== 'sem' && (
        <>
          <Field label={tipo === 'percentual' ? 'Percentual (%)' : 'Valor (R$)'}>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: T.text.tertiary, fontSize: 13 }}>{tipo === 'percentual' ? '%' : 'R$'}</span>
              <Input aria-label="Valor da comissão" inputMode="decimal" value={form.comissao_valor || ''} onChange={e => setForm((f: any) => ({ ...f, comissao_valor: e.target.value.replace(/[^0-9,]/g, '') }))} placeholder="0,00"
                style={{ paddingLeft: 36, fontVariantNumeric: 'tabular-nums' }} />
            </div>
          </Field>

          {tipo === 'percentual' && (
            <Field label="Base de cálculo">
              <SegmentedControl
                stretch
                value={base}
                onChange={(v) => setForm((f: any) => ({ ...f, comissao_base: v }))}
                options={[{ value: 'receita', label: 'Sobre receita' }, { value: 'lucro', label: 'Sobre lucro' }]}
              />
            </Field>
          )}
        </>
      )}
    </div>
  )
}
