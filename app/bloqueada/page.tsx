'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { entrarComSenha } from '@/lib/entrar'
import { lerBloqueio, limparBloqueio, type Bloqueio } from '@/lib/sessao'
import { TelaAzul, NumeroAzul, ColunaAzul, CampoAzul, AcaoAzul, LinkAzul, AvisoAzul } from '@/components/azul'

/** Computador bloqueado: a hora, quem estava usando e a senha para voltar à mesma tela. */
export default function Bloqueada() {
  const router = useRouter()
  const [quem, setQuem] = useState<Bloqueio | null>(null)
  const [agora, setAgora] = useState<Date | null>(null)
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [entrando, setEntrando] = useState(false)

  useEffect(() => {
    const b = lerBloqueio()
    if (!b) { router.replace('/login'); return }
    setQuem(b); setAgora(new Date())
    const t = setInterval(() => setAgora(new Date()), 1000)
    return () => clearInterval(t)
  }, [router])

  const voltar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!quem) return
    if (!senha) { setErro('Digite a sua senha.'); return }
    setEntrando(true); setErro('')
    const r = await entrarComSenha({ email: quem.email, senha })
    if (!r.destino) { setErro(r.erro || ''); setEntrando(false); return }
    limparBloqueio()
    // Troca de senha, primeiro acesso e escolha da clínica vêm antes da tela em que a pessoa estava
    router.replace(['/trocar-senha-obrigatoria', '/onboarding', '/escolher-clinica'].includes(r.destino) ? r.destino : quem.volta)
  }

  if (!quem || !agora) return <div className="az" />
  return (
    <TelaAzul rodape={<>
      <span>{quem.clinica}</span>
      <LinkAzul forte onClick={() => { limparBloqueio(); router.replace('/login') }}>Entrar com outra conta</LinkAzul>
    </>}>
      <NumeroAzul mudo rotulo={agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}>
        {agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
      </NumeroAzul>
      <ColunaAzul onSubmit={voltar}>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 500, letterSpacing: '-0.03em' }}>{quem.nome}</h1>
        {erro && <AvisoAzul>{erro}</AvisoAzul>}
        <input type="email" autoComplete="username" value={quem.email} readOnly hidden />
        <CampoAzul claro autoFocus rotulo="Senha" type="password" autoComplete="current-password" value={senha} onChange={e => setSenha(e.target.value)} />
        <AcaoAzul type="submit" carregando={entrando}>{entrando ? 'Abrindo…' : 'Desbloquear'}</AcaoAzul>
        <LinkAzul href="/forgot-password">Esqueci a senha</LinkAzul>
      </ColunaAzul>
    </TelaAzul>
  )
}
