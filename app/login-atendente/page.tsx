'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { guardarToken } from '@/lib/sessao'
import { TelaAzul, TituloAzul, ColunaAzul, CampoAzul, AcaoAzul, LinkAzul, AvisoAzul } from '@/components/azul'

export default function LoginAtendente() {
  const router = useRouter()
  const [form, setForm] = useState({ email: '', senha: '' })
  const [erro, setErro] = useState('')
  const [loading, setLoading] = useState(false)

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.email || !form.senha) { setErro('Preencha o e-mail e a senha.'); return }
    setLoading(true); setErro('')
    try {
      const res = await fetch('/api/atendentes/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      const data = await res.json()
      if (!data.atendente) { setErro(data.error || 'E-mail ou senha incorretos.'); return }
      guardarToken(data.token)
      localStorage.setItem('atendente', JSON.stringify(data.atendente))
      localStorage.setItem('medico', JSON.stringify({ id: data.atendente.medico_id, nome: data.atendente.nome, cargo: data.atendente.cargo, is_atendente: true }))
      // Cookies que o middleware usa para manter o atendente só no Chat
      document.cookie = 'is_atendente=true; path=/; max-age=86400'
      document.cookie = 'medico_id=' + data.atendente.medico_id + '; path=/; max-age=86400'
      router.push('/chat')
    } catch { setErro('Sem conexão com a internet. Confira e tente de novo.') }
    finally { setLoading(false) }
  }

  return (
    <TelaAzul logoParaSite rodape={<><span>Acesso de quem atende só as mensagens da clínica</span><LinkAzul href="/login" forte>Entrar no sistema completo</LinkAzul></>}>
      <TituloAzul destaque largura="7em">Vamos responder os pacientes?</TituloAzul>
      <ColunaAzul onSubmit={entrar}>
        {erro && <AvisoAzul>{erro}</AvisoAzul>}
        <CampoAzul claro rotulo="E-mail" type="email" autoComplete="username" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
        <CampoAzul rotulo="Senha" type="password" autoComplete="current-password" value={form.senha} onChange={e => setForm(f => ({ ...f, senha: e.target.value }))} />
        <AcaoAzul type="submit" carregando={loading}>{loading ? 'Entrando…' : 'Entrar'}</AcaoAzul>
      </ColunaAzul>
    </TelaAzul>
  )
}
