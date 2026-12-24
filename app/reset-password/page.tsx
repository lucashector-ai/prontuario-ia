'use client'
/** Nova senha pelo link do e-mail (/reset-password?token=…). A troca é feita em /api/reset-password. */
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { senhaEhForte } from '@/components/SenhaStrength'
import { TelaAzul, TituloAzul, ColunaAzul, CampoAzul, AcaoAzul, LinkAzul, AvisoAzul, RegrasDaSenha } from '@/components/azul'

function NovaSenha() {
  const router = useRouter()
  const token = useSearchParams()?.get('token') || ''
  const [senha, setSenha] = useState('')
  const [confirma, setConfirma] = useState('')
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    if (!senhaEhForte(senha)) return setErro('A senha ainda não atende a todas as regras.')
    if (senha !== confirma) return setErro('As duas senhas não são iguais.')
    setLoading(true); setErro('')
    try {
      const r = await fetch('/api/reset-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, senha }) })
      const j = await r.json()
      if (!r.ok) setErro(j.error || 'Não foi possível trocar a senha. Tente de novo.')
      else router.push('/login?senha=1')
    } catch { setErro('Sem conexão com a internet. Confira e tente de novo.') }
    finally { setLoading(false) }
  }

  if (!token) {
    return (
      <TelaAzul logoParaSite>
        <TituloAzul apoio="Abra de novo o link do e-mail ou peça outro.">Este link está incompleto</TituloAzul>
        <ColunaAzul><AcaoAzul tom="branca" larga seta href="/forgot-password">Pedir um novo link</AcaoAzul></ColunaAzul>
      </TelaAzul>
    )
  }
  return (
    <TelaAzul logoParaSite rodape={<><span /><LinkAzul href="/forgot-password" forte>Pedir um novo link</LinkAzul></>}>
      <TituloAzul largura="6em">Crie a sua nova senha</TituloAzul>
      <ColunaAzul onSubmit={salvar}>
        {erro && <AvisoAzul>{erro}</AvisoAzul>}
        <CampoAzul claro rotulo="Nova senha" type="password" autoComplete="new-password" autoFocus value={senha} onChange={e => setSenha(e.target.value)} />
        <CampoAzul rotulo="Repita a senha" type="password" autoComplete="new-password" value={confirma} onChange={e => setConfirma(e.target.value)} />
        <RegrasDaSenha senha={senha} />
        <AcaoAzul type="submit" carregando={loading}>{loading ? 'Salvando…' : 'Salvar e entrar'}</AcaoAzul>
      </ColunaAzul>
    </TelaAzul>
  )
}

export default function ResetPasswordPage() {
  return <Suspense fallback={<div className="az" />}><NovaSenha /></Suspense>
}
