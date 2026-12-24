'use client'
/**
 * Totem de autoatendimento (tablet ou tela de toque na entrada), aberto pelo link do
 * totem da sala de espera. Sem login.
 *   Tenho consulta → CPF → "é você?" → (cedo demais) → prioridade → senha
 *   Não tenho horário → prioridade → senha de balcão (a recepção chama)
 * Volta sozinho ao início quando fica parado. ?imprimir=1 imprime a senha
 * automaticamente (Chrome em modo quiosque com impressora térmica).
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { AcaoAzul, AvisoAzul, LogoAzul, OpcaoAzul, TelaAzul, TituloAzul } from '@/components/azul'
import { ArrowLeft, CalendarCheck, CircleCheck, Clock, Delete, HelpCircle, Keyboard, RotateCw, Ticket, UserRound, UserX } from '@/components/icones'
import { chegouCedo, horaSP } from '@/components/sala/regras'
import { ErroApi, totemBuscar, totemCheckin, totemDados, totemSenha, type AgendamentoTotem } from '@/lib/atendimento/cliente'
import { cpfValido, type Prioridade } from '@/lib/atendimento/comum'
import { ehDemo } from '@/lib/demo'

type Tela = 'inicio' | 'cpf' | 'escolher' | 'cedo' | 'prioridade' | 'senha' | 'erro' | 'offline'
type Fluxo = 'consulta' | 'balcao'

const AVISO_MS = 20000   // parado: pergunta se a pessoa ainda está ali
const VOLTA_MS = 30000   // e volta ao início
const SENHA_MS = 15000   // a tela da senha dura menos, já não há o que fazer nela

const OPCOES_PRIORIDADE: { valor: Prioridade; titulo: string; detalhe?: string }[] = [
  { valor: 'normal', titulo: 'Atendimento normal' },
  { valor: 'prioritario', titulo: 'Prioritário', detalhe: '60 anos ou mais, gestante, lactante, pessoa com deficiência, autismo, criança de colo, mobilidade reduzida' },
  { valor: 'prioritario_80', titulo: '80 anos ou mais', detalhe: 'Prioridade especial' },
]

const semRede = (e: any) => !(e instanceof ErroApi) && (e instanceof TypeError || !navigator.onLine)
const quando = (hora: string, medico?: string | null) => `${hora}${medico ? `, ${medico}` : ''}`

export default function TotemPage({ params }: { params: { token: string } }) {
  const [info, setInfo] = useState<{ setor: string; clinica: string | null; logo_url: string | null } | null>(null)
  const [indisponivel, setIndisponivel] = useState(false)
  const [tela, setTela] = useState<Tela>('inicio')
  const [fluxo, setFluxo] = useState<Fluxo>('consulta')
  const [cpf, setCpf] = useState('')
  const [ags, setAgs] = useState<AgendamentoTotem[]>([])
  const [escolhido, setEscolhido] = useState<AgendamentoTotem | null>(null)
  const [resultado, setResultado] = useState<{ senha: string; titulo: string; detalhe: string; prioritario: boolean } | null>(null)
  const [erro, setErro] = useState<{ titulo: string; apoio: string; digitar?: boolean } | null>(null)
  const [cpfErrado, setCpfErrado] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [parado, setParado] = useState(false)
  const ultimoToque = useRef(Date.now())

  const reiniciar = useCallback(() => {
    setTela('inicio'); setCpf(''); setAgs([]); setEscolhido(null); setResultado(null); setErro(null); setCpfErrado(false); setOcupado(false); setParado(false)
  }, [])

  const carregar = useCallback(async () => {
    try { setInfo(await totemDados(params.token)); setIndisponivel(false); setTela(t => t === 'offline' ? 'inicio' : t) }
    catch (e) { if (semRede(e)) setTela('offline'); else setIndisponivel(true) }
  }, [params.token])

  useEffect(() => { carregar() }, [carregar])
  const telaAgora = useRef(tela)
  useEffect(() => {
    telaAgora.current = tela
    if (tela === 'inicio' && !navigator.onLine) setTela('offline')
  }, [tela])

  // Sem internet nada funciona aqui: avisa na hora e volta sozinho quando a rede voltar
  useEffect(() => {
    // A senha já emitida continua na tela; o aviso vem depois, quando ela voltar ao início
    const caiu = () => { if (telaAgora.current !== 'senha') { reiniciar(); setTela('offline') } }
    window.addEventListener('offline', caiu); window.addEventListener('online', carregar)
    return () => { window.removeEventListener('offline', caiu); window.removeEventListener('online', carregar) }
  }, [carregar, reiniciar])
  useEffect(() => {
    if (tela !== 'offline') return
    const t = setInterval(() => { if (navigator.onLine) carregar() }, 10000)
    return () => clearInterval(t)
  }, [tela, carregar])

  // Parado: avisa aos 20 s e volta ao início aos 30 s. A senha fica 15 s na tela.
  useEffect(() => {
    ultimoToque.current = Date.now(); setParado(false)
    if (tela === 'inicio' || tela === 'offline') return
    const toque = () => { ultimoToque.current = Date.now(); setParado(false) }
    window.addEventListener('pointerdown', toque); window.addEventListener('keydown', toque)
    const t = setInterval(() => {
      if (ocupado) { ultimoToque.current = Date.now(); return }
      const ms = Date.now() - ultimoToque.current
      if (ms > (tela === 'senha' ? SENHA_MS : VOLTA_MS)) reiniciar()
      else if (tela !== 'senha' && ms > AVISO_MS) setParado(true)
    }, 1000)
    return () => { window.removeEventListener('pointerdown', toque); window.removeEventListener('keydown', toque); clearInterval(t) }
  }, [tela, ocupado, reiniciar])

  const falhou = (e: any) => {
    if (semRede(e)) { reiniciar(); setTela('offline'); return }
    setErro({ titulo: 'Não foi possível agora', apoio: e?.message || 'Pegue uma senha e a recepção ajuda você.' }); setTela('erro')
  }

  const buscar = async () => {
    const demo = params.token === 'demo' || ehDemo()
    if (!demo && !cpfValido(cpf)) { setCpfErrado(true); return }
    setOcupado(true)
    try {
      // Na demonstração, o CPF só de zeros mostra a tela de não encontrado
      const pendentes = demo && /^0+$/.test(cpf) ? [] : (await totemBuscar(params.token, cpf)).agendamentos
      if (!pendentes.length) { setErro({ titulo: 'Não encontramos sua consulta', apoio: 'Não há consulta para hoje com este CPF. Confira os números ou pegue uma senha para falar com a recepção.', digitar: true }); setTela('erro') }
      else if (pendentes.length === 1 && pendentes[0].senha) mostrarSenha(pendentes[0].senha, 'Sua chegada já estava confirmada', quando(pendentes[0].hora, pendentes[0].medico), false)
      else { setAgs(pendentes); setTela('escolher') }
    } catch (e: any) { falhou(e) }
    finally { setOcupado(false) }
  }

  const escolher = (a: AgendamentoTotem) => {
    if (a.senha) { mostrarSenha(a.senha, 'Sua chegada já estava confirmada', quando(a.hora, a.medico), false); return }
    setEscolhido(a); setTela(chegouCedo(a.hora, horaSP()) ? 'cedo' : 'prioridade')
  }

  const confirmar = async (prioridade: Prioridade) => {
    setOcupado(true)
    try {
      if (fluxo === 'consulta' && escolhido) {
        const r = await totemCheckin(params.token, cpf, escolhido.id, prioridade)
        mostrarSenha(r.senha, r.ja_existia ? 'Sua chegada já estava confirmada' : `Chegada confirmada${r.nome ? `, ${r.nome.split(' ')[0]}` : ''}`, quando(escolhido.hora, r.medico), r.prioridade !== 'normal')
      } else {
        const r = await totemSenha(params.token, prioridade, cpf ? 'sem_cpf' : 'sem_horario')
        mostrarSenha(r.senha, 'Pronto. A recepção vai chamar você', 'Atendimento sem hora marcada', prioridade !== 'normal')
      }
    } catch (e: any) { falhou(e) }
    finally { setOcupado(false) }
  }

  const mostrarSenha = (senha: string, titulo: string, detalhe: string, prioritario: boolean) => {
    setResultado({ senha, titulo, detalhe, prioritario }); setTela('senha')
    if (new URLSearchParams(window.location.search).get('imprimir') === '1') setTimeout(() => window.print(), 300)
  }

  const pegarSenha = () => { setFluxo('balcao'); setTela('prioridade') }
  const digitarDeNovo = () => { setCpf(''); setErro(null); setTela('cpf') }

  const topo = info?.logo_url ? <img className="totem-logo" src={info.logo_url} alt={info.clinica || ''} /> : <LogoAzul altura={36} />
  const moldura = (conteudo: React.ReactNode, voltar?: boolean) => (
    <div className="totem">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <TelaAzul composicao="vertical" topo={topo} direita={voltar ? <AcaoAzul tom="translucida" icone={ArrowLeft} onClick={reiniciar}>Início</AcaoAzul> : undefined}
        rodape={<><span>{[info?.clinica, info?.setor].filter(Boolean).join(', ')}</span><span>Seus dados ficam protegidos (LGPD)</span></>}>
        {conteudo}
      </TelaAzul>
      {parado && (
        <div className="totem-parado" role="alertdialog" aria-label="Você ainda está aí?">
          <div><b>Você ainda está aí?</b><p>Esta tela volta ao início em alguns segundos.</p></div>
          <AcaoAzul tom="escura" seta={false} larga={false} onClick={() => { ultimoToque.current = Date.now(); setParado(false) }}>Continuar</AcaoAzul>
        </div>
      )}
    </div>
  )

  if (indisponivel) return moldura(<TituloAzul apoio="Fale com a recepção para confirmar sua chegada.">Totem desligado no momento</TituloAzul>)

  if (tela === 'offline') return moldura(
    <>
      <div role="alert"><TituloAzul apoio="Fale com a recepção para confirmar sua chegada. Esta tela volta sozinha quando a internet voltar.">Estamos sem internet</TituloAzul></div>
      <div className="totem-opcoes"><OpcaoAzul principal icone={RotateCw} titulo="Tentar de novo" onClick={carregar} seta={false} /></div>
    </>)

  if (tela === 'inicio') return moldura(
    <>
      <TituloAzul largura="8em">Olá. Faça seu check-in.</TituloAzul>
      <div className="totem-opcoes">
        <OpcaoAzul principal icone={CalendarCheck} titulo="Tenho consulta" apoio="Confirme sua chegada com o CPF" onClick={() => { setFluxo('consulta'); setTela('cpf') }} />
        <OpcaoAzul icone={Ticket} titulo="Não tenho horário" apoio="Pegue uma senha para a recepção" onClick={pegarSenha} />
      </div>
    </>)

  if (tela === 'cpf') return moldura(
    <>
      <TituloAzul>Digite seu CPF</TituloAzul>
      <div className="totem-cpf" role="status" aria-label={cpf ? `${cpf.length} de 11 números digitados` : 'Nenhum número digitado'}>{formatarCpf(cpf) || <span>000.000.000-00</span>}</div>
      {cpfErrado && <AvisoAzul>Este CPF não existe. Confira os números e digite de novo.</AvisoAzul>}
      <Teclado valor={cpf} onChange={v => { setCpf(v); setCpfErrado(false) }} max={11} />
      <div className="totem-opcoes">
        <AcaoAzul tom="branca" larga disabled={cpf.length !== 11} carregando={ocupado} onClick={buscar} style={{ justifyContent: 'center' }}>{ocupado ? 'Buscando' : 'Continuar'}</AcaoAzul>
        <OpcaoAzul icone={HelpCircle} titulo="Não sei meu CPF" onClick={pegarSenha} />
      </div>
    </>, true)

  if (tela === 'escolher') return moldura(
    <>
      <TituloAzul>{ags.length === 1 ? 'É você?' : 'Qual é a sua consulta?'}</TituloAzul>
      <div className="totem-opcoes">
        {ags.map((a, i) => <OpcaoAzul key={a.id} principal={i === 0} icone={UserRound} titulo={ags.length === 1 ? `Sim, sou ${a.paciente || 'eu'}` : `${a.paciente || 'Consulta'}, às ${a.hora}`} apoio={ags.length === 1 ? `Consulta às ${quando(a.hora, a.medico)}` : a.medico} onClick={() => escolher(a)} />)}
        <OpcaoAzul icone={UserX} titulo="Não sou eu" onClick={() => { setErro({ titulo: 'Vamos resolver', apoio: 'Confira se o CPF está certo ou pegue uma senha para falar com a recepção.', digitar: true }); setTela('erro') }} />
      </div>
    </>, true)

  if (tela === 'cedo' && escolhido) return moldura(
    <>
      <TituloAzul apoio="Você chegou bem antes. Pode voltar mais perto do horário ou confirmar a chegada agora.">Sua consulta é às {escolhido.hora}</TituloAzul>
      <div className="totem-opcoes">
        <OpcaoAzul principal icone={Clock} titulo="Volto mais tarde" onClick={reiniciar} />
        <OpcaoAzul icone={CircleCheck} titulo="Confirmar chegada agora" onClick={() => setTela('prioridade')} />
      </div>
    </>, true)

  if (tela === 'prioridade') return moldura(
    <>
      <TituloAzul largura="10em">Você tem atendimento prioritário?</TituloAzul>
      <div className="totem-opcoes" aria-busy={ocupado}>
        {OPCOES_PRIORIDADE.map(o => <OpcaoAzul key={o.valor} principal={o.valor === 'normal'} titulo={o.titulo} apoio={o.detalhe} disabled={ocupado} onClick={() => confirmar(o.valor)} />)}
      </div>
    </>, true)

  if (tela === 'senha' && resultado) return moldura(
    <>
      <div role="status">
        <TituloAzul apoio={resultado.detalhe}>{resultado.titulo}</TituloAzul>
        <p className="totem-rotulo">Sua senha</p>
        <div className="az-numero totem-senha">{resultado.senha}</div>
        <p className="totem-frase">{resultado.prioritario ? 'Atendimento prioritário. ' : ''}Acompanhe a chamada no painel.</p>
      </div>
      <div className="totem-opcoes"><AcaoAzul tom="branca" larga onClick={reiniciar} style={{ justifyContent: 'center' }}>Pronto</AcaoAzul></div>
      {/* Comprovante para a impressora */}
      <div className="t-ticket" style={{ display: 'none' }}>
        <div style={{ fontSize: 14, fontWeight: 600 }}>{info?.clinica}</div>
        <div style={{ fontSize: 12 }}>Senha</div>
        <div style={{ fontSize: 56, fontWeight: 600 }}>{resultado.senha}</div>
        {resultado.prioritario && <div style={{ fontSize: 12, fontWeight: 600 }}>Atendimento prioritário</div>}
        <div style={{ fontSize: 12 }}>{resultado.detalhe}</div>
        <div style={{ fontSize: 12 }}>{new Date().toLocaleString('pt-BR')}</div>
      </div>
    </>)

  return moldura(
    <>
      <div role="alert"><TituloAzul apoio={erro?.apoio || 'Pegue uma senha e a recepção ajuda você.'}>{erro?.titulo || 'Não foi possível agora'}</TituloAzul></div>
      <div className="totem-opcoes">
        <OpcaoAzul principal icone={Ticket} titulo="Pegar uma senha" onClick={pegarSenha} />
        {erro?.digitar && <OpcaoAzul icone={Keyboard} titulo="Digitar o CPF de novo" onClick={digitarDeNovo} />}
      </div>
    </>, true)
}

const formatarCpf = (d: string) => d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2')

function Teclado({ valor, onChange, max }: { valor: string; onChange: (v: string) => void; max: number }) {
  const tecla = (k: string) => {
    if (k === 'apagar') onChange(valor.slice(0, -1))
    else if (k === 'limpar') onChange('')
    else if (valor.length < max) onChange(valor + k)
  }
  const teclas = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'limpar', '0', 'apagar']
  return (
    <div className="totem-teclado">
      {teclas.map(k => (
        <button key={k} type="button" className={k.length > 1 ? 'apoio' : undefined} onClick={() => tecla(k)} aria-label={k === 'apagar' ? 'Apagar o último número' : k === 'limpar' ? 'Limpar tudo' : k}>
          {k === 'apagar' ? <Delete size={30} aria-hidden /> : k === 'limpar' ? 'Limpar' : k}
        </button>
      ))}
    </div>
  )
}

const CSS = `
.totem { user-select: none; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
.totem .az { padding: 56px clamp(24px, 5.2vw, 56px); }
.totem .az-topo { min-height: 64px; }
.totem .az-corpo { padding: clamp(24px, 4vh, 72px) 0 32px; gap: 36px; width: 100%; max-width: 968px; margin: 0 auto; }
.totem .az-topo, .totem .az-rodape { width: 100%; max-width: 968px; margin: 0 auto; }
.totem .az-rodape { font-size: 17px; }
.totem .az-corpo .az-lado { flex: none; }
.totem .az-titulo { font-size: clamp(42px, 7.1vw, 92px); }
.totem .az-apoio { font-size: clamp(18px, 2.3vw, 26px); }
.totem-logo { height: 60px; max-width: 220px; object-fit: contain; background: #fff; border-radius: 12px; padding: 6px; box-sizing: border-box; }
.totem-opcoes { display: flex; flex-direction: column; gap: 12px; }
.totem .az-opcao { min-height: 92px; padding: 16px 26px; border-radius: 20px; }
.totem .az-opcao-titulo { font-size: 23px; } .totem .az-opcao-apoio { font-size: 17px; margin-top: 2px; }
.totem .totem-opcoes .az-acao { min-height: 92px; height: auto; border-radius: 20px; font-size: 23px; }
.totem-cpf { font-size: clamp(38px, 7vw, 76px); font-weight: 500; letter-spacing: -.03em; line-height: 1.1; font-variant-numeric: tabular-nums; white-space: nowrap; } .totem-cpf span { opacity: .45; }
.totem-teclado { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.totem-teclado button { height: clamp(72px, 7.2vh, 116px); border: 0; border-radius: 20px; background: var(--sobre-azul-opcao); color: #fff; font: inherit; font-size: 34px; font-weight: 500; display: grid; place-items: center; cursor: pointer; transition: background-color .2s, transform .15s; }
.totem-teclado button.apoio { background: none; font-size: 21px; }
.totem-teclado button:active { transform: scale(.97); background: rgba(255,255,255,.3); } .totem-teclado button:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
.totem-rotulo { margin: 48px 0 0; font-size: 22px; } .totem-frase { margin: 16px 0 0; font-size: clamp(18px, 2.3vw, 26px); }
.totem .totem-senha { font-size: clamp(110px, 25vw, 270px); }
.totem-parado { position: fixed; left: 24px; right: 24px; bottom: 24px; z-index: 5; max-width: 968px; margin: 0 auto; box-sizing: border-box; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px 24px; padding: 24px 28px; border-radius: 24px; background: #fff; color: var(--tinta); animation: az-entra .4s var(--curva) both; }
.totem-parado b { font-size: 26px; font-weight: 500; letter-spacing: -.03em; } .totem-parado p { margin: 4px 0 0; font-size: 18px; }
@media (max-width: 480px) { .totem .az { padding: 28px 20px; } .totem .az-corpo { gap: 24px; } .totem-teclado button { height: 64px; } .totem-parado .az-acao { width: 100%; justify-content: center; } }
@media print { body * { visibility: hidden } .t-ticket, .t-ticket * { visibility: visible } .t-ticket { position: fixed; inset: 0; display: block !important; text-align: center; font-family: system-ui; color: #000 } }
`
