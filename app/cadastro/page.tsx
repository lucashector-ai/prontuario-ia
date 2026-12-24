'use client'
/**
 * Criar conta, uma pergunta por tela: acesso → clínica → quem atende → se o dono também atende. A conta nasce na última
 * resposta e o primeiro acesso (/onboarding) continua na mesma sequência, com a mesma barra.
 */
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Network, Stethoscope, UsersTwo, Building2, Hospital } from '@/components/icones'
import { senhaEhForte } from '@/components/SenhaStrength'
import { notificar } from '@/components/ui/dialogos'
import { guardarToken } from '@/lib/sessao'
import { CHAVE_CONTA_NOVA, CHAVE_PERFIL_CADASTRO } from '@/lib/onboarding'
import { salvarClinica } from '@/lib/minha-clinica'
import { TelaAzul, TituloAzul, ColunaAzul, CampoAzul, AcaoAzul, LinkAzul, AvisoAzul, OpcaoAzul, ProgressoAzul, RegrasDaSenha } from '@/components/azul'

type Perfil = 'autonomo' | 'clinica' | 'rede'
const TAMANHOS: { titulo: string; apoio: string; perfil: Perfil; icone: any }[] = [
  { titulo: 'Só eu', apoio: 'Com ou sem secretária', perfil: 'autonomo', icone: Stethoscope },
  { titulo: 'Até 3 médicos', apoio: 'Com recepção', perfil: 'clinica', icone: UsersTwo },
  { titulo: 'De 4 a 10', apoio: 'Várias agendas e salas', perfil: 'clinica', icone: Building2 },
  { titulo: 'Mais de 10', apoio: 'Equipe grande em um endereço', perfil: 'clinica', icone: Hospital },
  { titulo: 'Tenho mais de uma unidade', apoio: 'Cada uma com a sua equipe', perfil: 'rede', icone: Network },
]

export default function CadastroPage() {
  const router = useRouter()
  const [etapa, setEtapa] = useState<1 | 2 | 3 | 4>(1)
  const [criando, setCriando] = useState<string | null>(null)
  const [erro, setErro] = useState<React.ReactNode>(null)
  const [form, setForm] = useState({ nome: '', email: '', senha: '', clinica: '', cidade: '' })
  const [aceite, setAceite] = useState(false)
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => { setForm(p => ({ ...p, [k]: e.target.value })); setErro(null) }

  function dadosDeAcesso(e: React.FormEvent) {
    e.preventDefault(); setErro(null)
    if (form.nome.trim().split(/\s+/).length < 2) return setErro('Escreva o seu nome e sobrenome.')
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) return setErro('Confira o e-mail. É com ele que você vai entrar.')
    if (!senhaEhForte(form.senha)) return setErro('A senha ainda não atende a todas as regras.')
    if (!aceite) return setErro('Para continuar, aceite os termos de uso e a política de privacidade.')
    setEtapa(2)
  }
  function dadosDaClinica(e: React.FormEvent) {
    e.preventDefault(); setErro(null)
    if (!form.clinica.trim()) return setErro('Escreva o nome que os pacientes vão ver.')
    setEtapa(3)
  }

  async function criar(perfil: Perfil, qual: string, tambemAtende = false) {
    if (criando) return
    setErro(null); setCriando(qual)
    const email = form.email.trim().toLowerCase(), nome = form.nome.trim(), clinica = form.clinica.trim()
    try {
      // Quem atende sozinho é médico E administrador (registro em medicos, cargo admin).
      // Dono de clínica que também atende: igual, só que com equipe. Quem só administra tem uma conta
      // de administrador, e quem atende entra depois pelo convite.
      const autonomo = perfil === 'autonomo' || tambemAtende
      const res = await fetch(autonomo ? '/api/cadastro-autonomo' : '/api/cadastro-clinica', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(autonomo
          ? { nome, email, senha: form.senha, empresa_nome: clinica, tipo_conta: perfil }
          : { tipo_conta: perfil, clinica: { nome: clinica, email }, admin: { nome, email, senha: form.senha }, medicos: [] }),
      })
      const data = await res.json()
      if (!res.ok) {
        if (/já (cadastrado|está em uso)/i.test(data.error || '')) {
          setEtapa(1); setErro(<>Este e-mail já tem uma conta. <a href="/login">Entrar</a></>); return
        }
        throw new Error(data.error || 'Não foi possível criar a conta agora. Tente de novo.')
      }
      // Entra direto com o token de verificação que acabou de ser criado
      const v = await (await fetch('/api/verificar-email', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: data.token_verificacao, tipo: autonomo ? 'medico' : 'admin' }),
      })).json()
      if (!v.ok) { router.push('/login?cadastrado=1'); return }

      guardarToken(v.token)
      const daClinica = v.tipo_conta === 'clinica'
      localStorage.setItem(daClinica ? 'clinica_admin' : 'medico', JSON.stringify(daClinica ? v.admin : v.medico))
      localStorage.removeItem(daClinica ? 'medico' : 'clinica_admin')
      if (v.clinica) localStorage.setItem('clinica', JSON.stringify(v.clinica))
      try {
        localStorage.setItem(CHAVE_PERFIL_CADASTRO, perfil === 'autonomo' ? 'autonomo' : 'clinica')
        localStorage.setItem(CHAVE_CONTA_NOVA, String((daClinica ? v.admin : v.medico)?.id || ''))
        localStorage.setItem('c360-tipo-conta', perfil === 'rede' ? 'rede' : '')
      } catch {}
      const clinicaId = v.clinica?.id || v.admin?.clinica_id || v.medico?.clinica_id
      if (form.cidade.trim() && clinicaId) {
        // A conta já existe: sem a cidade dá para seguir, mas a pessoa fica sabendo
        const error = await salvarClinica({ endereco: form.cidade.trim() })
        if (error) notificar('A conta foi criada, mas a cidade não foi salva. Complete depois em Configurações, Clínica.', 'erro')
      }
      router.push('/onboarding')
    } catch (e: any) {
      setErro(e.message === 'Failed to fetch' ? 'Sem conexão com a internet. Confira e tente de novo.' : e.message)
    } finally { setCriando(null) }
  }

  return (
    <TelaAzul logoParaSite
      direita={<span>Já tem conta? <LinkAzul href="/login" forte>Entrar</LinkAzul></span>}
      rodape={<>
        {etapa > 1 ? <LinkAzul onClick={() => { setErro(null); setEtapa((etapa - 1) as 1 | 2 | 3) }} disabled={!!criando}>Voltar</LinkAzul> : <LinkAzul href="/">Voltar para o site</LinkAzul>}
        <ProgressoAzul feitos={etapa - 1} total={7} largura={200} />
      </>}
    >
      {etapa === 1 && <>
        <TituloAzul key="t1" destaque largura="6em" apoio="Grátis para começar, sem cartão. Depois você convida a equipe.">Crie a sua clínica</TituloAzul>
        <ColunaAzul key="c1" onSubmit={dadosDeAcesso}>
          {erro && <AvisoAzul>{erro}</AvisoAzul>}
          <CampoAzul claro rotulo="Seu nome completo" autoComplete="name" value={form.nome} onChange={set('nome')} />
          <CampoAzul rotulo="E-mail" type="email" autoComplete="username" value={form.email} onChange={set('email')} />
          <CampoAzul rotulo="Senha" type="password" autoComplete="new-password" value={form.senha} onChange={set('senha')} />
          <RegrasDaSenha senha={form.senha} />
          <label style={{ display: 'flex', gap: 12, alignItems: 'flex-start', cursor: 'pointer', fontSize: 15 }}>
            <input type="checkbox" checked={aceite} onChange={e => { setAceite(e.target.checked); setErro(null) }} style={{ width: 20, height: 20, margin: '1px 0 0', accentColor: '#10192B', flexShrink: 0 }} />
            <span>Li e aceito os <a href="/termos" target="_blank" style={{ color: '#fff', textDecoration: 'underline', textUnderlineOffset: 3 }}>termos de uso</a> e a <a href="/privacidade" target="_blank" style={{ color: '#fff', textDecoration: 'underline', textUnderlineOffset: 3 }}>política de privacidade</a>.</span>
          </label>
          <AcaoAzul type="submit">Continuar</AcaoAzul>
        </ColunaAzul>
      </>}
      {etapa === 2 && <>
        <TituloAzul key="t2" largura="7em" apoio="É o nome que aparece para o paciente nas mensagens e nos documentos.">Como se chama a sua clínica?</TituloAzul>
        <ColunaAzul key="c2" onSubmit={dadosDaClinica}>
          {erro && <AvisoAzul>{erro}</AvisoAzul>}
          <CampoAzul claro rotulo="Nome da clínica ou consultório" autoComplete="organization" autoFocus value={form.clinica} onChange={set('clinica')} />
          <CampoAzul rotulo="Cidade e estado" value={form.cidade} onChange={set('cidade')} />
          <AcaoAzul type="submit">Continuar</AcaoAzul>
        </ColunaAzul>
      </>}
      {etapa === 3 && <>
        <TituloAzul key="t3" largura="6em" apoio="Ajusta o menu e as sugestões. Dá para mudar depois.">Quem vai atender?</TituloAzul>
        <ColunaAzul key="c3" larga>
          {erro && <AvisoAzul>{erro}</AvisoAzul>}
          {TAMANHOS.map(t => <OpcaoAzul key={t.titulo} icone={t.icone} titulo={t.titulo} apoio={criando === t.titulo ? 'Criando a sua conta…' : t.apoio} pressionado={criando === t.titulo} disabled={!!criando && criando !== t.titulo} onClick={() => t.perfil === 'clinica' ? (setErro(null), setEtapa(4)) : criar(t.perfil, t.titulo)} />)}
        </ColunaAzul>
      </>}
      {etapa === 4 && <>
        <TituloAzul key="t4" largura="6em" apoio="Assim a sua conta já nasce com agenda e prontuário, se você precisar.">Você também atende?</TituloAzul>
        <ColunaAzul key="c4" larga>
          {erro && <AvisoAzul>{erro}</AvisoAzul>}
          <OpcaoAzul icone={Stethoscope} titulo="Sim, também atendo" apoio={criando === 'sim' ? 'Criando a sua conta…' : 'Você administra e tem a sua agenda'} pressionado={criando === 'sim'} disabled={criando === 'nao'} onClick={() => criar('clinica', 'sim', true)} />
          <OpcaoAzul icone={Building2} titulo="Não, só administro" apoio={criando === 'nao' ? 'Criando a sua conta…' : 'Você cadastra quem atende em seguida'} pressionado={criando === 'nao'} disabled={criando === 'sim'} onClick={() => criar('clinica', 'nao')} />
        </ColunaAzul>
      </>}
    </TelaAzul>
  )
}
