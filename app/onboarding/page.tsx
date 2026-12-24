'use client'
/**
 * Primeiro acesso: uma pergunta por tela, cada resposta salva na hora. "Fazer depois" pula o passo;
 * o que ficar para trás aparece em /primeiros-passos. O nome da clínica e o tamanho da equipe
 * vêm do cadastro (/cadastro), que usa a mesma barra de progresso.
 */
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase, tokenSessao } from '@/lib/supabase'
import { usePlano } from '@/lib/usePlano'
import { ehGratis } from '@/lib/planos'
import { salvarClinica as salvarDadosClinica } from '@/lib/minha-clinica'
import { primeiroNome } from '@/lib/nome'
import { CHAVE_CONTA_NOVA, CHAVE_PERFIL_CADASTRO, CHAVE_TOUR_PENDENTE } from '@/lib/onboarding'
import { ehApoio } from '@/lib/cargos'
import { destinoInicial } from '@/lib/destino'
import { ESPECIALIDADES_CFM } from '@/lib/especialidades'
import { parseConfig } from '@/lib/agenda-publica/slots'
import { avisoDemo, CLINICA_DEMO, comDemo, ehDemo, MEDICO_DEMO } from '@/lib/demo'
import { ImportarPacientes } from '@/components/ImportarPacientes'
import { Compass, FileUp, MessageCircle, Mic, Users, UserPlus, Stethoscope, LayoutDashboard } from '@/components/icones'
import { TelaAzul, TituloAzul, ColunaAzul, CampoAzul, AcaoAzul, LinkAzul, AvisoAzul, OpcaoAzul, ProgressoAzul } from '@/components/azul'

type Passo = 'clinica' | 'voce' | 'especialidade' | 'horarios' | 'equipe' | 'pacientes' | 'whatsapp' | 'consulta' | 'pronto'
const DIAS = [['Seg', 1, 'Segunda'], ['Ter', 2, 'Terça'], ['Qua', 3, 'Quarta'], ['Qui', 4, 'Quinta'], ['Sex', 5, 'Sexta'], ['Sáb', 6, 'Sábado'], ['Dom', 0, 'Domingo']] as const
const COMUNS = ['Clínica Médica', 'Ginecologia e Obstetrícia', 'Pediatria', 'Dermatologia']
const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function OnboardingPage() {
  const router = useRouter()
  const plano = usePlano()
  const [conta, setConta] = useState<{ tipo: 'clinica' | 'medico'; dados: any } | null>(null)
  const [novo, setNovo] = useState(false)               // veio do cadastro agora (nome da clínica já respondido)
  const [i, setI] = useState(0)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [clinica, setClinica] = useState({ nome: '', endereco: '' })
  const [voce, setVoce] = useState({ nome: '', crm: '', especialidade: '' })
  const [busca, setBusca] = useState('')
  const [dias, setDias] = useState<number[]>([1, 2, 3, 4, 5])
  const [horas, setHoras] = useState({ inicio: '08:00', fim: '18:00' })
  const [importar, setImportar] = useState(false)
  const [importou, setImportou] = useState(false)
  const [migracao, setMigracao] = useState(false)
  const [ligarWhats, setLigarWhats] = useState(false)
  const [pediuPlano, setPediuPlano] = useState(false)

  useEffect(() => {
    if (ehDemo()) {
      setConta({ tipo: 'medico', dados: { ...MEDICO_DEMO, cargo: 'admin', onboarding_concluido: false } })
      setVoce({ nome: MEDICO_DEMO.nome, crm: MEDICO_DEMO.crm, especialidade: '' })
      setClinica({ nome: CLINICA_DEMO.nome, endereco: 'São Paulo, SP' })
      return
    }
    const ca = localStorage.getItem('clinica_admin'), m = localStorage.getItem('medico')
    const dados = JSON.parse(ca || m || 'null')
    if (!dados) { router.replace('/login'); return }
    const tipo = ca ? 'clinica' as const : 'medico' as const
    if (dados.onboarding_concluido) { router.replace(destinoInicial(tipo, dados)); return }
    try { setNovo(!!dados.id && localStorage.getItem(CHAVE_CONTA_NOVA) === String(dados.id)) } catch {}
    setConta({ tipo, dados })
    setVoce({ nome: dados.nome || '', crm: dados.crm || '', especialidade: dados.especialidade || '' })
    if (dados.clinica_id) {
      supabase.from('clinicas').select('nome, endereco').eq('id', dados.clinica_id).single()
        .then(({ data }) => { if (data) setClinica({ nome: data.nome || '', endereco: data.endereco || '' }) })
    }
  }, [router])

  const dados = conta?.dados
  const apoio = conta?.tipo === 'medico' && ehApoio(dados?.cargo)
  const dono = conta?.tipo === 'clinica' || dados?.cargo === 'admin'
  const [comEquipe, setComEquipe] = useState(false)   // dono que atende e tem equipe
  useEffect(() => { try { setComEquipe(localStorage.getItem(CHAVE_PERFIL_CADASTRO) === 'clinica') } catch {} }, [])
  const passos: Passo[] = useMemo(() => {
    if (!conta) return []
    if (apoio) return ['voce', 'pronto']
    if (conta.tipo === 'clinica') return [...(novo ? [] : ['clinica' as const]), 'horarios', 'equipe', 'pacientes', 'whatsapp', 'pronto']
    if (dono) return [...(novo ? [] : ['clinica' as const]), 'especialidade', 'voce', 'horarios', ...(comEquipe ? ['equipe' as const] : []), 'pacientes', 'whatsapp', 'consulta', 'pronto']
    return ['especialidade', 'voce', 'horarios', 'consulta', 'pronto'] // médico convidado pela clínica
  }, [conta, novo, apoio, dono, comEquipe])

  if (!conta) return <div className="az" />
  const passo = passos[i]
  const antes = novo ? 3 : 0 // as três respostas do cadastro contam na barra
  const nome = primeiroNome(voce.nome || dados.nome, '')
  const seguir = () => { setErro(''); setI(x => Math.min(x + 1, passos.length - 1)) }
  const voltar = () => { setErro(''); setI(x => Math.max(0, x - 1)) }

  async function gravar(fn: () => PromiseLike<{ error: any }>) {
    setErro('')
    if (ehDemo()) { seguir(); return }
    setSalvando(true)
    try {
      const { error } = await fn()
      if (error) throw error
      seguir()
    } catch { setErro('Não foi possível salvar. Confira a conexão e tente de novo.') }
    finally { setSalvando(false) }
  }
  /** Atualiza o cadastro do médico no banco e no navegador. */
  async function gravarMedico(campos: Record<string, any>) {
    const r = await supabase.from('medicos').update(campos).eq('id', dados.id)
    if (!r.error) {
      const atual = { ...dados, ...campos }
      setConta({ tipo: 'medico', dados: atual })
      localStorage.setItem('medico', JSON.stringify(atual))
    }
    return r
  }

  const salvarClinica = (e: React.FormEvent) => {
    e.preventDefault()
    if (!clinica.nome.trim()) return setErro('Escreva o nome que os pacientes vão ver.')
    const campos = { nome: clinica.nome.trim(), endereco: clinica.endereco.trim() || null }
    gravar(async () => {
      const falha = await salvarDadosClinica(campos), r = { error: falha ? { message: falha } : null }
      // O menu da conta e a senha impressa leem o nome guardado aqui
      if (!r.error) try { localStorage.setItem('clinica', JSON.stringify({ ...JSON.parse(localStorage.getItem('clinica') || '{}'), id: dados.clinica_id, ...campos })) } catch { /* o próximo login atualiza */ }
      return r
    })
  }
  const salvarVoce = (e: React.FormEvent) => {
    e.preventDefault()
    if (!voce.nome.trim()) return setErro('Escreva o seu nome.')
    if (!apoio && !voce.crm.trim()) return setErro('Preencha o registro. Ele sai nos prontuários e nas receitas.')
    gravar(() => gravarMedico(apoio ? { nome: voce.nome.trim() } : { nome: voce.nome.trim(), crm: voce.crm.trim() }))
  }
  const escolherEspecialidade = (esp: string) => { setVoce(v => ({ ...v, especialidade: esp })); gravar(() => gravarMedico({ especialidade: esp })) }
  const salvarHorarios = () => {
    if (!dias.length) return setErro('Escolha pelo menos um dia.')
    if (horas.inicio >= horas.fim) return setErro('O fim precisa ser depois do início.')
    if (conta.tipo === 'clinica') {
      const nomes = DIAS.filter(d => dias.includes(d[1])).map(d => d[0]).join(', ')
      return gravar(async () => { const falha = await salvarDadosClinica({ horarios: `${nomes}, das ${horas.inicio} às ${horas.fim}` }); return { error: falha ? { message: falha } : null } })
    }
    // A agenda online usa a mesma configuração (dias e horários do médico)
    let atual: any = dados.agenda_publica_config
    if (typeof atual === 'string') { try { atual = JSON.parse(atual) } catch { atual = null } }
    gravar(() => gravarMedico({ agenda_publica_config: { ...parseConfig(atual), dias_semana: [...dias].sort((a, b) => a - b), horario_inicio: horas.inicio, horario_fim: horas.fim } }))
  }
  /** Pedido para a equipe do Clinical 360 (chega por e-mail e no painel interno). */
  async function pedir(recurso: string, feito: () => void) {
    if (ehDemo()) { avisoDemo(); feito(); return }
    setSalvando(true); setErro('')
    try {
      const t = tokenSessao()
      const r = await fetch('/api/planos/interesse', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) }, body: JSON.stringify({ recurso }) })
      if (!r.ok) throw new Error()
      feito()
    } catch { setErro('Não foi possível enviar o pedido agora. Tente de novo.') }
    finally { setSalvando(false) }
  }

  async function concluir(destino?: string, tour = false) {
    const alvo = destino ?? destinoInicial(conta!.tipo, { ...dados, onboarding_concluido: true })
    if (ehDemo()) { avisoDemo(); router.replace(comDemo(tour ? alvo + (alvo.includes('?') ? '&' : '?') + 'tour=1' : alvo)); return }
    setSalvando(true)
    // Pelo servidor: a conta da clínica não é gravada pelo navegador, e o começo voltava a cada login
    const r = await fetch('/api/minha-conta', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ onboarding_concluido: true }) }).catch(() => null)
    if (!r?.ok) { setErro('Não foi possível salvar. Confira a conexão e tente de novo.'); setSalvando(false); return }
    localStorage.setItem(conta!.tipo === 'medico' ? 'medico' : 'clinica_admin', JSON.stringify({ ...dados, onboarding_concluido: true }))
    try { if (tour) localStorage.setItem(CHAVE_TOUR_PENDENTE, '1') } catch {}
    router.replace(alvo)
  }

  const q = semAcento(busca.trim())
  const sugestoes = q ? ESPECIALIDADES_CFM.filter(e => semAcento(e).includes(q)).slice(0, 4) : COMUNS
  const aviso = erro && <AvisoAzul>{erro}</AvisoAzul>

  return (
    <>
      <TelaAzul
        direita={passo !== 'pronto' && !apoio ? <LinkAzul forte onClick={seguir} disabled={salvando}>Fazer depois</LinkAzul> : undefined}
        rodape={<>
          {i > 0 ? <LinkAzul onClick={voltar} disabled={salvando}>Voltar</LinkAzul> : <span />}
          <ProgressoAzul feitos={antes + i + (passo === 'pronto' ? 1 : 0)} total={antes + passos.length} largura={200} />
        </>}
      >
        {passo === 'clinica' && <>
          <TituloAzul key="a" largura="7em" apoio="É o nome que aparece para o paciente nas mensagens e nos documentos.">Como se chama a sua clínica?</TituloAzul>
          <ColunaAzul key="b" onSubmit={salvarClinica}>{aviso}
            <CampoAzul claro rotulo="Nome da clínica ou consultório" autoFocus value={clinica.nome} onChange={e => setClinica({ ...clinica, nome: e.target.value })} />
            <CampoAzul rotulo="Cidade e estado" value={clinica.endereco} onChange={e => setClinica({ ...clinica, endereco: e.target.value })} />
            <AcaoAzul type="submit" carregando={salvando}>Continuar</AcaoAzul>
          </ColunaAzul>
        </>}

        {passo === 'especialidade' && <>
          <TituloAzul key="a" largura="7em" apoio="A IA usa os termos e o modelo de prontuário da sua área.">Qual é a sua especialidade?</TituloAzul>
          <ColunaAzul key="b" larga onSubmit={e => { e.preventDefault(); const alvo = q ? sugestoes[0] || busca.trim() : ''; if (alvo) escolherEspecialidade(alvo) }}>{aviso}
            <CampoAzul claro rotulo="Buscar especialidade" autoFocus value={busca} onChange={e => setBusca(e.target.value)} />
            {sugestoes.map(s => <OpcaoAzul key={s} titulo={s} pressionado={voce.especialidade === s} disabled={salvando} onClick={() => escolherEspecialidade(s)} />)}
            {!!q && !sugestoes.length && <OpcaoAzul titulo={`Usar "${busca.trim()}"`} apoio="Não está na lista, mas você pode usar assim" disabled={salvando} onClick={() => escolherEspecialidade(busca.trim())} />}
          </ColunaAzul>
        </>}

        {passo === 'voce' && <>
          <TituloAzul key="a" largura="7em" apoio={apoio ? 'O seu nome aparece nas chegadas e nos agendamentos que você fizer.' : 'Estes dados saem nos prontuários, nas receitas e nos documentos.'}>{apoio ? 'Como a equipe chama você?' : 'Quem assina os prontuários?'}</TituloAzul>
          <ColunaAzul key="b" onSubmit={salvarVoce}>{aviso}
            <CampoAzul claro rotulo="Nome completo" autoComplete="name" autoFocus value={voce.nome} onChange={e => setVoce({ ...voce, nome: e.target.value })} />
            {!apoio && <CampoAzul rotulo="CRM e estado, como 12345-SP" value={voce.crm} onChange={e => setVoce({ ...voce, crm: e.target.value })} />}
            <AcaoAzul type="submit" carregando={salvando}>Continuar</AcaoAzul>
          </ColunaAzul>
        </>}

        {passo === 'horarios' && <>
          <TituloAzul key="a" largura="7em" apoio="A agenda abre com estes horários. Exceções e intervalos você ajusta depois.">{conta.tipo === 'clinica' ? 'Quando a clínica atende?' : 'Quando você atende?'}</TituloAzul>
          <ColunaAzul key="b" larga>{aviso}
            <div className="az-entra" role="group" aria-label="Dias de atendimento" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              {DIAS.map(([curto, n, longo]) => {
                const on = dias.includes(n)
                return <button key={n} type="button" aria-pressed={on} aria-label={longo} onClick={() => setDias(l => on ? l.filter(x => x !== n) : [...l, n])} style={{ width: 64, height: 64, borderRadius: '50%', border: 0, cursor: 'pointer', font: 'inherit', fontWeight: 500, background: on ? '#fff' : 'rgba(255,255,255,.14)', color: on ? '#1D2A44' : '#fff', transition: 'background .25s' }}>{curto}</button>
              })}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {(['inicio', 'fim'] as const).map(k => (
                <label key={k} style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 15 }}>{k === 'inicio' ? 'Começa às' : 'Termina às'}
                  <input type="time" className="az-campo" style={{ colorScheme: 'dark' }} value={horas[k]} onChange={e => setHoras({ ...horas, [k]: e.target.value })} />
                </label>
              ))}
            </div>
            <AcaoAzul onClick={salvarHorarios} carregando={salvando}>Continuar</AcaoAzul>
          </ColunaAzul>
        </>}

        {passo === 'equipe' && <>
          <TituloAzul key="a" largura="7em" apoio="Cada pessoa tem o próprio acesso e vê só o que precisa.">Quem trabalha com você?</TituloAzul>
          <ColunaAzul key="b" larga>{aviso}
            {ehGratis(plano) ? <>
              {conta.tipo === 'clinica' && <OpcaoAzul principal icone={UserPlus} titulo="Cadastrar quem atende" apoio="O Grátis inclui 1 profissional" disabled={salvando} onClick={() => concluir('/admin?add=medico')} />}
              <OpcaoAzul principal={!pediuPlano && conta.tipo !== 'clinica'} feito={pediuPlano} icone={UserPlus} titulo={pediuPlano ? 'Pedido enviado' : 'Quero um plano para a equipe'} apoio={pediuPlano ? 'A nossa equipe fala com você por e-mail' : 'A conta começa no Grátis, com 1 profissional'} disabled={salvando || pediuPlano} seta={!pediuPlano} onClick={() => pedir('Equipe com mais pessoas', () => setPediuPlano(true))} />
              <OpcaoAzul icone={Stethoscope} titulo={pediuPlano ? 'Continuar' : conta.tipo === 'clinica' ? 'Cadastrar depois' : 'Vou começar sem a equipe'} apoio={conta.tipo === 'clinica' ? 'Sem ninguém que atenda, não dá para gravar consultas' : 'Dá para convidar depois'} onClick={seguir} />
            </> : <>
              <OpcaoAzul principal icone={UserPlus} titulo="Convidar agora" apoio="Médicos, recepção e enfermagem" disabled={salvando} onClick={() => concluir('/admin?add=medico')} />
              <OpcaoAzul icone={Stethoscope} titulo="Convidar depois" apoio="Em Configurações, Equipe e acessos" onClick={seguir} />
            </>}
          </ColunaAzul>
        </>}

        {passo === 'pacientes' && <>
          <TituloAzul key="a" largura="8em" apoio="Nome, telefone e nascimento já bastam para começar.">Quer trazer os seus pacientes?</TituloAzul>
          <ColunaAzul key="b" larga>{aviso}
            <OpcaoAzul principal icone={FileUp} titulo="Enviar planilha" apoio="Excel, CSV ou Google Planilhas" onClick={() => ehDemo() ? (avisoDemo(), seguir()) : setImportar(true)} />
            <OpcaoAzul icone={Users} feito={migracao} titulo={migracao ? 'Pedido enviado' : 'Deixar com a nossa equipe'} apoio={migracao ? 'Falamos com você por e-mail' : 'Conte de qual sistema você vem'} disabled={salvando || migracao} seta={!migracao} onClick={() => pedir('Migração de pacientes de outro sistema', () => setMigracao(true))} />
            <OpcaoAzul icone={UserPlus} titulo={migracao ? 'Continuar' : 'Começar do zero'} apoio={migracao ? undefined : 'Cadastre conforme os pacientes chegam'} onClick={seguir} />
          </ColunaAzul>
        </>}

        {passo === 'whatsapp' && <>
          <TituloAzul key="a" largura="7em" apoio="O número continua no seu celular. As conversas aparecem também em Mensagens.">Vamos ligar o WhatsApp?</TituloAzul>
          <ColunaAzul key="b" larga>{aviso}
            <OpcaoAzul principal icone={MessageCircle} titulo="Ligar ao terminar" apoio="Precisa do WhatsApp Business no celular e do Facebook da clínica" onClick={() => { setLigarWhats(true); seguir() }} />
            <OpcaoAzul icone={LayoutDashboard} titulo="Agora não" apoio="Em Configurações, Clínica, Canais" onClick={() => { setLigarWhats(false); seguir() }} />
          </ColunaAzul>
        </>}

        {passo === 'consulta' && <>
          <TituloAzul key="a" largura="7em" apoio="Fale por um minuto como se estivesse com um paciente e veja o prontuário ficar pronto.">Faça uma consulta de teste</TituloAzul>
          <ColunaAzul key="b" larga>{aviso}
            <OpcaoAzul principal icone={Mic} titulo="Começar a ouvir" apoio="O navegador vai pedir para usar o microfone" disabled={salvando} onClick={() => concluir('/nova-consulta')} />
            <OpcaoAzul icone={LayoutDashboard} titulo="Deixar para depois" onClick={seguir} />
          </ColunaAzul>
        </>}

        {passo === 'pronto' && <>
          <TituloAzul key="a" destaque largura="7em" apoio={ligarWhats ? 'Falta só ligar o WhatsApp.' : 'O que ficou para depois está em Primeiros passos, no Início.'}>Tudo pronto{nome ? `, ${nome}` : ''}.</TituloAzul>
          <ColunaAzul key="b" larga>{aviso}
            {ligarWhats && <OpcaoAzul principal icone={MessageCircle} titulo="Ligar o WhatsApp" apoio="Abre os canais da clínica" disabled={salvando} onClick={() => concluir('/minha-clinica?aba=canais')} />}
            <OpcaoAzul principal={!ligarWhats} icone={LayoutDashboard} titulo="Entrar no sistema" disabled={salvando} onClick={() => concluir()} />
            <OpcaoAzul icone={Compass} titulo="Entrar com um tour" apoio="Um minuto, mostrando cada parte da tela" disabled={salvando} onClick={() => concluir(undefined, true)} />
          </ColunaAzul>
        </>}
      </TelaAzul>
      <ImportarPacientes aberto={importar} onFechar={() => { setImportar(false); if (importou) seguir() }} onImportado={() => setImportou(true)} medicoId={conta.tipo === 'medico' ? dados.id : undefined} clinicaId={dados.clinica_id} />
    </>
  )
}
