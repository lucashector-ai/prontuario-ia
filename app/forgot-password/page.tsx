'use client'
import { useState } from 'react'
import { TelaAzul, TituloAzul, ColunaAzul, CampoAzul, AcaoAzul, LinkAzul, AvisoAzul } from '@/components/azul'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [enviado, setEnviado] = useState(false)
  const [erro, setErro] = useState('')
  const [loading, setLoading] = useState(false)

  async function enviar(e?: React.FormEvent) {
    e?.preventDefault()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setErro('Confira o e-mail digitado.')
    setLoading(true); setErro('')
    try {
      const res = await fetch('/api/forgot-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim() }) })
      const data = await res.json()
      if (data.ok) setEnviado(true)
      else setErro(data.error || 'Não foi possível enviar agora. Tente de novo.')
    } catch { setErro('Sem conexão com a internet. Confira e tente de novo.') }
    finally { setLoading(false) }
  }

  const rodape = <><span /><LinkAzul href="/login" forte>Voltar para o login</LinkAzul></>
  if (enviado) {
    return (
      <TelaAzul logoParaSite rodape={rodape}>
        <TituloAzul largura="7em" apoio={<>Se houver uma conta com <strong style={{ fontWeight: 600 }}>{email.trim()}</strong>, o link chega em alguns minutos e vale por 1 hora. Olhe também a caixa de spam.</>}>Olhe o seu e-mail</TituloAzul>
        <ColunaAzul>
          {erro && <AvisoAzul>{erro}</AvisoAzul>}
          <AcaoAzul tom="translucida" larga onClick={() => enviar()} carregando={loading}>{loading ? 'Enviando…' : 'Enviar de novo'}</AcaoAzul>
          <LinkAzul onClick={() => { setEnviado(false); setErro('') }}>Usar outro e-mail</LinkAzul>
        </ColunaAzul>
      </TelaAzul>
    )
  }
  return (
    <TelaAzul logoParaSite rodape={rodape}>
      <TituloAzul largura="7em" apoio="Enviamos um link para você criar uma senha nova.">Vamos recuperar o acesso</TituloAzul>
      <ColunaAzul onSubmit={enviar}>
        {erro && <AvisoAzul>{erro}</AvisoAzul>}
        <CampoAzul claro rotulo="E-mail" type="email" autoComplete="email" autoFocus value={email} onChange={e => setEmail(e.target.value)} />
        <AcaoAzul type="submit" carregando={loading}>{loading ? 'Enviando…' : 'Enviar o link'}</AcaoAzul>
      </ColunaAzul>
    </TelaAzul>
  )
}
