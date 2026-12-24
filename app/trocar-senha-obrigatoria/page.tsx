'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { senhaEhForte } from '@/components/SenhaStrength'
import { primeiroNome } from '@/lib/nome'
import { TelaAzul, TituloAzul, ColunaAzul, CampoAzul, AcaoAzul, AvisoAzul, RegrasDaSenha } from '@/components/azul'

/** Primeiro acesso com senha provisória: a pessoa cria a própria senha. */
export default function TrocarSenhaObrigatoria() {
  const router = useRouter()
  const [medico, setMedico] = useState<any>(null)
  const [senha, setSenha] = useState('')
  const [confirma, setConfirma] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    const m = JSON.parse(localStorage.getItem('medico') || 'null')
    if (!m) { router.push('/login'); return }
    if (!m.senha_provisoria) { router.push('/onboarding'); return }
    setMedico(m)
  }, [router])

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault(); setErro('')
    if (!senhaEhForte(senha)) return setErro('A senha ainda não atende a todas as regras.')
    if (senha !== confirma) return setErro('As duas senhas não são iguais.')
    setSalvando(true)
    try {
      const res = await fetch('/api/trocar-senha', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ medico_id: medico.id, senha_nova: senha }) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      localStorage.setItem('medico', JSON.stringify({ ...medico, senha_provisoria: false }))
      router.push('/onboarding')
    } catch (e: any) { setErro(e.message || 'Não foi possível salvar a senha. Tente de novo.') }
    finally { setSalvando(false) }
  }

  if (!medico) return <div className="az" />
  return (
    <TelaAzul>
      <TituloAzul largura="7em" apoio="A senha que você recebeu era provisória. Esta só você vai saber.">Olá, {primeiroNome(medico.nome)}. Crie a sua senha</TituloAzul>
      <ColunaAzul onSubmit={salvar}>
        {erro && <AvisoAzul>{erro}</AvisoAzul>}
        <CampoAzul claro rotulo="Nova senha" type="password" autoComplete="new-password" autoFocus value={senha} onChange={e => setSenha(e.target.value)} />
        <CampoAzul rotulo="Repita a senha" type="password" autoComplete="new-password" value={confirma} erro={!!confirma && senha !== confirma} onChange={e => setConfirma(e.target.value)} />
        <RegrasDaSenha senha={senha} />
        <AcaoAzul type="submit" carregando={salvando}>{salvando ? 'Salvando…' : 'Salvar e continuar'}</AcaoAzul>
      </ColunaAzul>
    </TelaAzul>
  )
}
