'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { entrarComSenha } from '@/lib/entrar'
import { TelaAzul, TituloAzul, ColunaAzul, CampoAzul, AcaoAzul, LinkAzul, AvisoAzul, useSaudacao } from '@/components/azul'

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const saudacao = useSaudacao()
  const [form, setForm] = useState({ email: '', senha: '' })
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [clinica, setClinica] = useState('')

  useEffect(() => {
    if (searchParams?.get('cadastrado') === '1') setAviso('Conta criada. Entre com seu e-mail e senha.')
    if (searchParams?.get('senha') === '1') setAviso('Senha trocada. Entre com a nova senha.')
    if (searchParams?.get('expirou') === '1') setAviso('Sua sessão terminou. Entre de novo para continuar.')
    try { setClinica(localStorage.getItem('c360-ultima-clinica') || '') } catch {}
  }, [searchParams])

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.email || !form.senha) { setErro('Preencha o e-mail e a senha.'); return }
    setCarregando(true); setErro(''); setAviso('')
    const r = await entrarComSenha(form)
    if (r.destino) router.push(r.destino)
    else setErro(r.erro || '')
    setCarregando(false)
  }

  return (
    <TelaAzul logoParaSite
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
        </div>
      </ColunaAzul>
    </TelaAzul>
  )
}

export default function LoginPage() {
  return <Suspense fallback={<div className="az" />}><LoginForm /></Suspense>
}
