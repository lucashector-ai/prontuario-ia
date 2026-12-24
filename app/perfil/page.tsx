'use client'
import { useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { ehApoio, NOME_CARGO } from '@/lib/cargos'
import { senhaEhForte } from '@/components/SenhaStrength'
import { EspecialidadeSelect } from '@/components/EspecialidadeSelect'
import { Input, Textarea, Button, Field, Avatar } from '@/components/ui'
import { notificar } from '@/components/ui/dialogos'
import { Bloco, EsqueletoConfig, Painel, PaginaConfig } from '@/components/configuracoes/base'
import { usePageHeader } from '@/components/shell/header-context'
import { avisoDemo, comDemo, ehDemo, CLINICA_DEMO, MEDICO_DEMO } from '@/lib/demo'

const SENHA_VAZIA = { atual: '', nova: '', confirma: '' }

export default function PerfilPage() {
  const router = useRouter()
  const [medico, setMedico] = useState<any>(null)
  const [contaClinica, setContaClinica] = useState(false)
  const [form, setForm] = useState({ nome: '', especialidade: '', crm: '', telefone: '', clinica: '', bio: '' })
  const [salvando, setSalvando] = useState(false)
  const [senhaForm, setSenhaForm] = useState(SENHA_VAZIA)
  const [salvandoSenha, setSalvandoSenha] = useState(false)
  const [uploadandoFoto, setUploadandoFoto] = useState(false)
  const fotoInputRef = useRef<HTMLInputElement>(null)
  const [senhaAberta, setSenhaAberta] = useState(false)
  usePageHeader('Meu perfil')

  useEffect(() => {
    const ca = localStorage.getItem('clinica_admin')
    const m = localStorage.getItem('medico')
    // Demonstração: perfil da médica fictícia
    const demo = ehDemo()
    if (!demo && !ca && !m) { router.push('/login'); return }
    const med = demo
      ? { ...MEDICO_DEMO, clinica: CLINICA_DEMO.nome, bio: 'Clínica médica com foco em prevenção e acompanhamento de doenças crônicas.' }
      : ca ? JSON.parse(ca) : JSON.parse(m!)
    setContaClinica(!demo && !!ca)
    setMedico(med)
    setForm({
      nome: med.nome || '',
      especialidade: med.especialidade || '',
      crm: med.crm || '',
      telefone: med.telefone || '',
      clinica: med.clinica || '',
      bio: med.bio || '',
    })
  }, [router])

  const uploadFoto = async (file: File) => {
    if (!file || !medico) return
    if (ehDemo()) { avisoDemo(); return }
    setUploadandoFoto(true)
    const reader = new FileReader()
    reader.onerror = () => { setUploadandoFoto(false); notificar('Não foi possível ler a imagem. Tente outro arquivo.', 'erro') }
    reader.onload = async (e) => {
      const base64 = e.target?.result as string
      const { error } = await supabase.from('medicos').update({ foto_url: base64 }).eq('id', medico.id)
      setUploadandoFoto(false)
      if (error) { notificar('Não foi possível salvar a foto. Tente uma imagem menor.', 'erro'); return }
      const novoMedico = { ...medico, foto_url: base64 }
      localStorage.setItem('medico', JSON.stringify(novoMedico))
      setMedico(novoMedico)
      notificar('Foto atualizada')
    }
    reader.readAsDataURL(file)
  }

  async function salvarPerfil() {
    if (ehDemo()) { setMedico({ ...medico, ...form }); avisoDemo(); return }
    setSalvando(true)
    const { error } = await supabase.from('medicos').update({ ...form }).eq('id', medico.id)
    setSalvando(false)
    if (error) { notificar('Não foi possível salvar. Confira a conexão e tente de novo.', 'erro'); return }
    const novoMedico = { ...medico, ...form }
    localStorage.setItem('medico', JSON.stringify(novoMedico))
    setMedico(novoMedico)
    notificar('Perfil salvo')
  }

  const fecharSenha = () => { setSenhaForm(SENHA_VAZIA); setSenhaAberta(false) }

  async function salvarSenha() {
    if (!senhaEhForte(senhaForm.nova)) return notificar('A nova senha precisa ter 8 ou mais caracteres, com letra maiúscula, minúscula e número.', 'erro')
    if (senhaForm.nova !== senhaForm.confirma) return notificar('As duas senhas novas estão diferentes. Digite de novo.', 'erro')
    if (ehDemo()) { fecharSenha(); avisoDemo(); return }
    setSalvandoSenha(true)
    try {
      const res = await fetch('/api/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ medico_id: medico.id, senha_atual: senhaForm.atual, senha_nova: senhaForm.nova })
      })
      const data = await res.json()
      if (!data.ok) throw new Error(data.error)
      notificar('Senha trocada')
      fecharSenha()
    } catch (e: any) {
      notificar(e.message || 'Não foi possível trocar a senha. Tente de novo.', 'erro')
    }
    setSalvandoSenha(false)
  }

  const set = (campo: keyof typeof form) => (e: { target: { value: string } }) => setForm(p => ({ ...p, [campo]: e.target.value }))
  const setSenha = (campo: keyof typeof SENHA_VAZIA) => (e: { target: { value: string } }) => setSenhaForm(p => ({ ...p, [campo]: e.target.value }))
  const apoio = ehApoio(medico?.cargo)
  const cargo = contaClinica ? 'Conta da clínica' : NOME_CARGO[medico?.cargo] || 'Médico'

  return (
    <PaginaConfig>
      <Painel titulo="Meu perfil" descricao={contaClinica ? 'A conta que administra a clínica.' : apoio ? 'Seus dados de acesso.' : 'Seus dados aparecem nos prontuários e para os pacientes.'}>
        {!medico ? <EsqueletoConfig /> : <>
          <form className="cfg-bloco" onSubmit={e => { e.preventDefault(); salvarPerfil() }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <Avatar nome={(medico.nome || '').replace(/^Dra?\.\s*/, '')} src={medico.foto_url} size={52} />
              <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 500 }}>{medico.nome || 'Sem nome'}</div>
                <p className="cfg-apoio" style={{ overflowWrap: 'anywhere' }}>{[cargo, medico.email].filter(Boolean).join(', ')}</p>
              </div>
              {!contaClinica && <Button type="button" variant="secondary" disabled={uploadandoFoto} onClick={() => fotoInputRef.current?.click()}>{uploadandoFoto ? 'Enviando' : 'Trocar foto'}</Button>}
              <input ref={fotoInputRef} type="file" accept="image/*" aria-label="Foto do perfil" style={{ display: 'none' }} onChange={e => e.target.files?.[0] && uploadFoto(e.target.files[0])} />
            </div>

            {contaClinica ? (
              <p className="cfg-apoio">Nome, telefone e endereço da clínica ficam em <button type="button" className="cfg-link" onClick={() => router.push('/minha-clinica')}>Dados da clínica</button>.</p>
            ) : <>
              <div className="cfg-duas">
                <Field label="Nome completo"><Input aria-label="Nome completo" value={form.nome} onChange={set('nome')} placeholder="Ex.: João Silva" /></Field>
                <Field label="Telefone"><Input aria-label="Telefone" type="tel" value={form.telefone} onChange={set('telefone')} placeholder="(11) 99999-9999" /></Field>
                {!apoio && <>
                  <Field label="Especialidade"><div className="cfg-esp"><EspecialidadeSelect value={form.especialidade} onChange={v => setForm(p => ({ ...p, especialidade: v }))} /></div></Field>
                  <Field label="CRM"><Input aria-label="CRM" value={form.crm} onChange={set('crm')} placeholder="Ex.: 12345-SP" /></Field>
                </>}
                <Field label="Nome da clínica" style={{ gridColumn: '1 / -1' }}><Input aria-label="Nome da clínica" value={form.clinica} onChange={set('clinica')} placeholder="Ex.: Clínica São Paulo" /></Field>
                {!apoio && <Field label="Apresentação" style={{ gridColumn: '1 / -1' }}><Textarea aria-label="Apresentação" value={form.bio} onChange={set('bio')} placeholder="Sua formação, experiência e forma de atender" rows={3} /></Field>}
              </div>
              <div><Button type="submit" disabled={salvando}>{salvando ? 'Salvando' : 'Salvar alterações'}</Button></div>
            </>}
          </form>

          {contaClinica ? (
            // /api/change-password só atende contas de médico e equipe; a conta da clínica troca a senha pelo e-mail
            <Bloco titulo="Senha" descricao="A senha da conta da clínica é trocada por e-mail. Você recebe um link para criar a nova."
              acao={<Button variant="secondary" onClick={() => router.push('/forgot-password')}>Trocar por e-mail</Button>} />
          ) : (
            <Bloco titulo="Senha" descricao="Use 8 ou mais caracteres, com letra maiúscula, minúscula e número."
              acao={!senhaAberta && <Button variant="secondary" onClick={() => setSenhaAberta(true)}>Trocar senha</Button>}>
              {senhaAberta && (
                <form style={{ display: 'flex', flexDirection: 'column', gap: 16 }} onSubmit={e => { e.preventDefault(); salvarSenha() }}>
                  <div className="cfg-tres">
                    <Field label="Senha atual"><Input aria-label="Senha atual" type="password" autoComplete="current-password" value={senhaForm.atual} onChange={setSenha('atual')} /></Field>
                    <Field label="Nova senha"><Input aria-label="Nova senha" type="password" autoComplete="new-password" value={senhaForm.nova} onChange={setSenha('nova')} /></Field>
                    <Field label="Repita a nova senha"><Input aria-label="Repita a nova senha" type="password" autoComplete="new-password" value={senhaForm.confirma} onChange={setSenha('confirma')} /></Field>
                  </div>
                  <div className="cfg-acoes">
                    <Button type="submit" variant="secondary" disabled={salvandoSenha}>{salvandoSenha ? 'Trocando' : 'Trocar senha'}</Button>
                    <Button type="button" variant="ghost" onClick={fecharSenha}>Cancelar</Button>
                  </div>
                </form>
              )}
            </Bloco>
          )}

          <Bloco titulo="Privacidade e LGPD" descricao="Exporte seus dados ou exclua a conta."
            acao={<Button variant="secondary" onClick={() => router.push(comDemo('/lgpd'))}>Abrir</Button>} />
        </>}
      </Painel>
    </PaginaConfig>
  )
}
