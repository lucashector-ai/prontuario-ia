'use client'
/** Convite da equipe: a pessoa abre o link, vê a clínica e cria a própria senha. */
import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { senhaEhForte } from '@/components/SenhaStrength'
import { TelaAzul, TituloAzul, ColunaAzul, CampoAzul, AcaoAzul, LinkAzul, AvisoAzul, RegrasDaSenha } from '@/components/azul'
import { guardarToken } from '@/lib/sessao'
import { NOME_CARGO } from '@/lib/cargos'
import { primeiroNome } from '@/lib/nome'

export default function ConvitePage() {
  const { token } = useParams<{ token: string }>()
  const router = useRouter()
  const [dados, setDados] = useState<{ nome: string; email: string; cargo: string; clinica: string | null } | null>(null)
  const [erro, setErro] = useState('')
  const [senha, setSenha] = useState('')
  const [confirma, setConfirma] = useState('')
  const [aceitou, setAceitou] = useState(false)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    fetch('/api/convite?token=' + encodeURIComponent(token)).then(async r => {
      const j = await r.json()
      if (!r.ok) setErro(j.error || 'Convite inválido.')
      else setDados(j)
    }).catch(() => setErro('Sem conexão com a internet. Confira e tente de novo.'))
  }, [token])

  async function criar(e: React.FormEvent) {
    e.preventDefault(); setErro('')
    if (!senhaEhForte(senha)) return setErro('A senha ainda não atende a todas as regras.')
    if (senha !== confirma) return setErro('As senhas não são iguais.')
    setSalvando(true)
    try {
      const r = await fetch('/api/convite', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, senha }) })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error)
      guardarToken(j.token)
      localStorage.setItem('medico', JSON.stringify(j.medico))
      if (j.clinica) localStorage.setItem('clinica', JSON.stringify(j.clinica))
      localStorage.removeItem('clinica_admin')
      router.replace('/onboarding')
    } catch (e: any) { setErro(e.message || 'Não foi possível criar a senha.') } finally { setSalvando(false) }
  }

  if (!dados) {
    return (
      <TelaAzul>
        <TituloAzul largura="7em" apoio={erro || 'Só um instante.'}>{erro ? 'Este convite não abriu' : 'Abrindo o convite'}</TituloAzul>
        <ColunaAzul>{erro && <AcaoAzul tom="branca" larga seta href="/login">Ir para o login</AcaoAzul>}</ColunaAzul>
      </TelaAzul>
    )
  }

  const papel = (NOME_CARGO[dados.cargo] || 'Médico').toLowerCase()
  if (!aceitou) {
    return (
      <TelaAzul rodape={<span>Convite para {dados.email}</span>}>
        <TituloAzul largura="10em" apoio={`${primeiroNome(dados.nome, 'Olá')}, o seu acesso é de ${papel}.`}>{dados.clinica || 'Uma clínica'} convidou você para a equipe</TituloAzul>
        <ColunaAzul>
          <AcaoAzul tom="branca" larga seta onClick={() => setAceitou(true)}>Aceitar convite</AcaoAzul>
          <LinkAzul href="/">Conhecer o Clinical 360</LinkAzul>
        </ColunaAzul>
      </TelaAzul>
    )
  }
  return (
    <TelaAzul rodape={<LinkAzul onClick={() => { setErro(''); setAceitou(false) }}>Voltar</LinkAzul>}>
      <TituloAzul largura="6em" apoio={<>Você vai entrar com <strong style={{ fontWeight: 600 }}>{dados.email}</strong>.</>}>Crie a sua senha</TituloAzul>
      <ColunaAzul onSubmit={criar}>
        {erro && <AvisoAzul>{erro}</AvisoAzul>}
        <CampoAzul claro rotulo="Nova senha" type="password" autoComplete="new-password" autoFocus value={senha} onChange={e => setSenha(e.target.value)} />
        <CampoAzul rotulo="Repita a senha" type="password" autoComplete="new-password" value={confirma} erro={!!confirma && senha !== confirma} onChange={e => setConfirma(e.target.value)} />
        <RegrasDaSenha senha={senha} />
        <AcaoAzul type="submit" carregando={salvando}>{salvando ? 'Entrando…' : 'Entrar na equipe'}</AcaoAzul>
      </ColunaAzul>
    </TelaAzul>
  )
}
