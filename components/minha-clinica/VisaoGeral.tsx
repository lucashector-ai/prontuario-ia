'use client'
import { FILTRO_APOIO } from '@/lib/cargos'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { salvarClinica } from '@/lib/minha-clinica'
import { CircleAlert } from '@/components/icones'
import { Avatar, Button, EmptyState, Field, Input, Textarea } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { Bloco, EsqueletoConfig, Painel } from '@/components/configuracoes/base'
import { avisoDemo, comDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'
import { CLINICA_DEMO_COMPLETA, EQUIPE_DEMO, PACIENTES_TOTAL_DEMO } from './demo'

function formatarTelefone(v: string) {
  const nums = v.replace(/\D/g, '').slice(0, 11)
  if (nums.length <= 2) return nums
  if (nums.length <= 6) return `(${nums.slice(0, 2)}) ${nums.slice(2)}`
  if (nums.length <= 10) return `(${nums.slice(0, 2)}) ${nums.slice(2, 6)}-${nums.slice(6)}`
  return `(${nums.slice(0, 2)}) ${nums.slice(2, 7)}-${nums.slice(7)}`
}

type CampoKey = 'nome' | 'telefone' | 'endereco' | 'site' | 'horarios' | 'descricao'
const CHAVES: CampoKey[] = ['nome', 'telefone', 'endereco', 'site', 'horarios', 'descricao']
const n = (v: number, um: string, varios: string) => `${v.toLocaleString('pt-BR')} ${v === 1 ? um : varios}`

export function VisaoGeral() {
  const router = useRouter()
  const [medico, setMedico] = useState<any>(null)
  const [ehAdmin, setEhAdmin] = useState(false)
  const [clinica, setClinica] = useState<any>(null)
  const [form, setForm] = useState<Record<CampoKey, string>>({
    nome: '', endereco: '', telefone: '', site: '', horarios: '', descricao: '',
  })
  const [erro, setErro] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [uploadandoLogo, setUploadandoLogo] = useState(false)
  const [stats, setStats] = useState({ medicos: 0, pacientes: 0 })
  const [profissionais, setProfissionais] = useState<any[]>([])
  const logoRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (ehDemo()) {
      // Demonstração: clínica e equipe fictícias
      const c = CLINICA_DEMO_COMPLETA
      setMedico(MEDICO_DEMO); setEhAdmin(true); setClinica(c)
      setForm({ nome: c.nome, endereco: c.endereco, telefone: c.telefone, site: c.site, horarios: c.horarios, descricao: c.descricao })
      const pros = EQUIPE_DEMO.filter(p => p.cargo === 'medico' || p.cargo === 'admin')
      setStats({ medicos: pros.length, pacientes: PACIENTES_TOTAL_DEMO })
      setProfissionais(pros)
      return
    }
    const ca_ = localStorage.getItem('clinica_admin')
    const m = ca_ || localStorage.getItem('medico')
    if (!m) { router.push('/login'); return }
    const med = JSON.parse(m); setMedico(med)
    setEhAdmin(!!ca_ || med.cargo === 'admin')
    carregar(med.clinica_id || med.id)
  }, [router])

  const carregar = async (clinicaId: string) => {
    setErro(false)
    const { data } = await supabase.from('clinicas').select('id, nome, endereco, telefone, site, horarios, descricao, logo_url, tipo, plano, criado_em').eq('id', clinicaId).single()
    if (!data) { setErro(true); return }
    {
      setClinica(data)
      setForm({
        nome: data.nome || '',
        endereco: data.endereco || '',
        telefone: data.telefone || '',
        site: data.site || '',
        horarios: data.horarios || '',
        descricao: data.descricao || '',
      })
      const [{ count: nMedicos }, { count: nPacientes }, { data: pros }] = await Promise.all([
        supabase.from('medicos').select('id', { count: 'exact', head: true }).eq('clinica_id', clinicaId).not('cargo', 'in', FILTRO_APOIO).eq('ativo', true),
        supabase.from('pacientes').select('*', { count: 'exact', head: true }).eq('clinica_id', clinicaId).then(r => r.error ? { count: 0 } : r),
        supabase.from('medicos').select('id, nome, especialidade, crm, foto_url, cargo').eq('clinica_id', clinicaId).eq('ativo', true).not('cargo', 'in', FILTRO_APOIO).order('criado_em'),
      ])
      setStats({ medicos: nMedicos || 0, pacientes: nPacientes || 0 })
      setProfissionais(pros || [])
    }
  }

  // Campos alterados em relação ao que está salvo
  const alterados = CHAVES.filter(k => (clinica?.[k] || '') !== form[k])

  const salvarTudo = async () => {
    if (!clinica || alterados.length === 0) return
    const update: any = {}
    alterados.forEach(k => { update[k] = form[k] })
    if (ehDemo()) { setClinica({ ...clinica, ...update }); avisoDemo(); return }
    setSalvando(true)
    const falha = await salvarClinica(update)
    if (falha) {
      notificar(falha, 'erro')
    } else {
      notificar('Alterações salvas')
      setClinica({ ...clinica, ...update })
    }
    setSalvando(false)
  }

  const descartar = () => {
    if (!clinica) return
    setForm({
      nome: clinica.nome || '', endereco: clinica.endereco || '', telefone: clinica.telefone || '',
      site: clinica.site || '', horarios: clinica.horarios || '', descricao: clinica.descricao || '',
    })
  }

  const uploadLogo = async (file: File) => {
    if (ehDemo()) { avisoDemo(); return }
    setUploadandoLogo(true)
    const reader = new FileReader()
    reader.onload = async (e) => {
      const base64 = e.target?.result as string
      const falha = await salvarClinica({ logo_url: base64 })
      if (falha) notificar(`O logo não foi salvo. ${falha}`, 'erro')
      else { setClinica((p: any) => ({ ...p, logo_url: base64 })); notificar('Logo salvo') }
      setUploadandoLogo(false)
    }
    reader.readAsDataURL(file)
  }

  const set = (key: CampoKey, valor: string) => {
    setForm(p => ({ ...p, [key]: key === 'telefone' ? formatarTelefone(valor) : valor }))
  }

  if (erro) return (
    <Painel titulo="Dados da clínica">
      <EmptyState icon={CircleAlert} titulo="Os dados da clínica não carregaram" descricao="Confira a conexão com a internet e tente de novo."
        acao={<Button variant="secondary" onClick={() => carregar(medico.clinica_id || medico.id)}>Tentar de novo</Button>} />
    </Painel>
  )
  if (!medico || !clinica) return <Painel titulo="Dados da clínica"><EsqueletoConfig /></Painel>

  const desde = clinica.criado_em ? new Date(clinica.criado_em).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : ''
  const resumo = [n(stats.medicos, 'médico ativo', 'médicos ativos'), n(stats.pacientes, 'paciente', 'pacientes'), desde && `no Clinical 360 desde ${desde}`].filter(Boolean).join(', ')

  return (
    <Painel titulo="Dados da clínica" descricao="Aparecem para a equipe, nos prontuários e nas mensagens aos pacientes.">
      <form className="cfg-bloco" onSubmit={e => { e.preventDefault(); salvarTudo() }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <Avatar nome={clinica.nome || 'Clínica'} src={clinica.logo_url} size={52} forma="square" />
          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 500 }}>{clinica.nome || 'Sua clínica'}</div>
            <p className="cfg-apoio">{resumo}</p>
          </div>
          <Button type="button" variant="secondary" onClick={() => logoRef.current?.click()} disabled={uploadandoLogo}>{uploadandoLogo ? 'Enviando' : 'Trocar logo'}</Button>
          <input ref={logoRef} type="file" accept="image/*" aria-label="Logo da clínica" style={{ display: 'none' }} onChange={e => e.target.files?.[0] && uploadLogo(e.target.files[0])} />
        </div>

        <div className="cfg-duas">
          <Field label="Nome da clínica"><Input aria-label="Nome da clínica" value={form.nome} onChange={e => set('nome', e.target.value)} placeholder="Ex.: Clínica São Lucas" /></Field>
          <Field label="Telefone"><Input aria-label="Telefone" type="tel" value={form.telefone} onChange={e => set('telefone', e.target.value)} placeholder="(11) 99999-9999" maxLength={15} /></Field>
          <Field label="Endereço" style={{ gridColumn: '1 / -1' }}><Input aria-label="Endereço" value={form.endereco} onChange={e => set('endereco', e.target.value)} placeholder="Rua das Flores, 123, Centro, São Paulo, SP" /></Field>
          <Field label="Site"><Input aria-label="Site" value={form.site} onChange={e => set('site', e.target.value)} placeholder="www.suaclinica.com.br" /></Field>
          <Field label="Horário de funcionamento"><Input aria-label="Horário de funcionamento" value={form.horarios} onChange={e => set('horarios', e.target.value)} placeholder="Seg a sex 8h às 18h, sáb 8h às 12h" /></Field>
          <Field label="Sobre a clínica" hint="Especialidades, convênios e o que mais o paciente costuma perguntar." style={{ gridColumn: '1 / -1' }}>
            <Textarea aria-label="Sobre a clínica" rows={3} value={form.descricao} onChange={e => set('descricao', e.target.value)} placeholder="Ex.: clínica de cardiologia e clínica médica" />
          </Field>
        </div>
        <div className="cfg-acoes">
          <Button type="submit" disabled={salvando || alterados.length === 0}>{salvando ? 'Salvando' : 'Salvar alterações'}</Button>
          {alterados.length > 0 && <Button type="button" variant="secondary" onClick={descartar} disabled={salvando}>Descartar</Button>}
        </div>
      </form>

      <Bloco titulo="Profissionais" acao={ehAdmin && <button type="button" className="cfg-link" onClick={() => router.push(comDemo('/admin'))}>Ver equipe</button>}>
        {profissionais.length === 0 ? <p className="cfg-apoio">Nenhum profissional ativo.</p> : (
          <div className="cfg-lista">
            {profissionais.map(p => (
              <div key={p.id} className="cfg-linha">
                <Avatar nome={(p.nome || '').replace(/^Dra?\.\s*/, '')} src={p.foto_url} size={32} />
                <span className="corpo"><span className="nome">{p.nome}</span><small>{[p.especialidade, p.crm && `CRM ${p.crm}`].filter(Boolean).join(', ') || 'Sem especialidade'}</small></span>
                {p.cargo === 'admin' && <span>Administrador</span>}
              </div>
            ))}
          </div>
        )}
      </Bloco>
    </Painel>
  )
}
