'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabaseAuth } from '@/lib/supabase'
import { guardarToken } from '@/lib/sessao'
import { destinoInicial } from '@/lib/destino'
import { TelaAzul, TituloAzul, ColunaAzul, CampoAzul, AcaoAzul, LinkAzul, AvisoAzul, useSaudacao } from '@/components/azul'

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const saudacao = useSaudacao()
  const [form, setForm] = useState({ email: '', senha: '' })
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [carregandoGoogle, setCarregandoGoogle] = useState(false)
  const [clinica, setClinica] = useState('')

  useEffect(() => {
    if (searchParams?.get('cadastrado') === '1') setAviso('Conta criada. Entre com seu e-mail e senha.')
    if (searchParams?.get('senha') === '1') setAviso('Senha trocada. Entre com a nova senha.')
    if (searchParams?.get('expirou') === '1') setAviso('Sua sessão terminou. Entre de novo para continuar.')
    try { setClinica(localStorage.getItem('c360-ultima-clinica') || '') } catch {}
  }, [searchParams])

  const handleGoogle = async () => {
    setCarregandoGoogle(true); setErro('')
    const falhou = () => { setErro('Entrar com Google ainda não está disponível. Use seu e-mail e senha.'); setCarregandoGoogle(false) }
    try {
      const { error } = await supabaseAuth.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/auth/callback` } })
      if (error) falhou()
    } catch { falhou() }
  }

  const lembrarClinica = (nome?: string) => { try { if (nome) localStorage.setItem('c360-ultima-clinica', nome) } catch {} }

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.email || !form.senha) { setErro('Preencha o e-mail e a senha.'); return }
    setCarregando(true); setErro(''); setAviso('')
    try {
      const res = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      const data = await res.json()
      if (!res.ok) { setErro(data.error || 'Não foi possível entrar. Tente de novo.'); return }
      guardarToken(data.token)
      lembrarClinica(data.clinica?.nome)

      if (data.tipo === 'clinica') {
        localStorage.setItem('clinica_admin', JSON.stringify(data.admin))
        localStorage.setItem('clinica', JSON.stringify(data.clinica))
        localStorage.removeItem('medico')
        router.push(destinoInicial('clinica', data.admin))
        return
      }
      if (data.tipo === 'medico' && data.medico) {
        localStorage.setItem('medico', JSON.stringify(data.medico))
        if (data.clinica) localStorage.setItem('clinica', JSON.stringify(data.clinica))
        localStorage.removeItem('clinica_admin')
        router.push(data.precisa_trocar_senha ? '/trocar-senha-obrigatoria' : destinoInicial('medico', data.medico))
        return
      }
      setErro('Não foi possível entrar. Tente de novo.')
    } catch {
      setErro('Sem conexão com a internet. Confira e tente de novo.')
    } finally {
      setCarregando(false)
    }
  }

  return (
    <TelaAzul
      rodape={<>
        <span style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 20px', alignItems: 'center' }}>
          {clinica && <span>{clinica}</span>}
          <LinkAzul href="/termos">Termos</LinkAzul>
          <LinkAzul href="/privacidade">Privacidade</LinkAzul>
        </span>
        <span style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 24px' }}>
          <LinkAzul href="/login-atendente">Entrar como atendente</LinkAzul>
          <LinkAzul href="/cadastro" forte>Criar conta</LinkAzul>
        </span>
      </>}
    >
      <TituloAzul destaque largura="8em">{saudacao || 'Olá.'} Vamos atender?</TituloAzul>
      <ColunaAzul onSubmit={entrar}>
        {aviso && <AvisoAzul tom="ok">{aviso}</AvisoAzul>}
        {erro && <AvisoAzul>{erro}</AvisoAzul>}
        <CampoAzul claro rotulo="E-mail" type="email" autoComplete="username" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
        <CampoAzul rotulo="Senha" type="password" autoComplete="current-password" required value={form.senha} onChange={e => setForm({ ...form, senha: e.target.value })} />
        <AcaoAzul type="submit" carregando={carregando}>{carregando ? 'Entrando…' : 'Entrar'}</AcaoAzul>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <LinkAzul href="/forgot-password">Esqueci a senha</LinkAzul>
          <LinkAzul onClick={handleGoogle} disabled={carregandoGoogle}>{carregandoGoogle ? 'Abrindo o Google…' : 'Entrar com Google'}</LinkAzul>
        </div>
      </ColunaAzul>
    </TelaAzul>
  )
}

export default function LoginPage() {
  return <Suspense fallback={<div className="az" />}><LoginForm /></Suspense>
}
