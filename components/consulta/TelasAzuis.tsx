'use client'
/** Momentos da consulta e do ditado em tela cheia azul: pronta, ouvindo, escrevendo e encerrada. */
import { useEffect, useState } from 'react'
import { AcaoAzul, AvisoAzul, ColunaAzul, LinkAzul, LogoAzul, NumeroAzul, OndaDeVoz, OpcaoAzul, TelaAzul, TituloAzul } from '@/components/azul'
import { Avatar } from '@/components/ui'
import { ArrowRight, CircleCheck, CircleDashed, ClipboardList, Mic, Pause, Play, TriangleAlert, Type, X } from '@/components/icones'
import { ConsentimentoGravacao } from '@/components/atendimento/ConsentimentoGravacao'
import { ChaveAoVivo } from '@/components/atendimento/ChaveAoVivo'
import { ehDemo } from '@/lib/demo'
import { CamadaAzul } from './CamadaAzul'
import type { Consulta } from './useConsulta'
import { horaDe } from './assinatura'
import { alergiaEmFrase, type PessoaDaConsulta } from './pessoa'

export const mmss = (s: number) => (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0')

function Pessoa({ p, comAlergia }: { p: PessoaDaConsulta | null; comAlergia?: boolean }) {
  if (!p) return <LogoAzul />
  const linha = [p.idade !== null ? `${p.idade} anos` : null, comAlergia && p.alergias.length ? alergiaEmFrase(p.alergias).replace('A', 'a') : p.convenio].filter(Boolean).join(', ')
  return <div className="cz-pessoa"><Avatar nome={p.nome} src={p.foto} size={44} /><div style={{ minWidth: 0 }}><b>{p.nome}</b>{linha && <span>{linha}</span>}</div></div>
}

const VISTO = 'c360-microfone-explicado'
/** Só na primeira vez (ou se estiver bloqueado) o navegador precisa de explicação. */
function useMicrofone() {
  const [estado, setEstado] = useState<'ok' | 'primeira' | 'bloqueado'>('ok')
  useEffect(() => {
    if (ehDemo()) return
    let vivo = true
    const visto = () => { try { return !!localStorage.getItem(VISTO) } catch { return true } }
    const sem = () => { if (vivo && !visto()) setEstado('primeira') }
    if (!navigator.permissions?.query) { sem(); return () => { vivo = false } }
    navigator.permissions.query({ name: 'microphone' as PermissionName })
      .then(p => { if (vivo) p.state === 'denied' ? setEstado('bloqueado') : p.state === 'prompt' && sem() }).catch(sem)
    return () => { vivo = false }
  }, [])
  return estado
}

function TelaPronta({ pessoa, autorizou, onAutorizar, onComecar, onEscrever, onFicha, onFechar }: {
  pessoa: PessoaDaConsulta | null; autorizou: boolean; onAutorizar: (v: boolean) => void
  onComecar: () => void; onEscrever: () => void; onFicha?: () => void; onFechar: () => void
}) {
  const mic = useMicrofone()
  const comecar = () => { try { localStorage.setItem(VISTO, '1') } catch {}; onComecar() }
  const titulo = !pessoa ? 'Tudo pronto para ouvir' : pessoa.sexo === 'F' ? `${pessoa.primeiro} está pronta` : pessoa.sexo === 'M' ? `${pessoa.primeiro} está pronto` : `Tudo pronto para ${pessoa.primeiro}`
  return (
      <TelaAzul topo={<Pessoa p={pessoa} />} direita={<div className="cz-topo-acoes"><AcaoAzul tom="translucida" icone={X} onClick={onFechar}>Fechar</AcaoAzul></div>}>
        <TituloAzul apoio={pessoa ? pessoa.motivo ? `Motivo: ${pessoa.motivo}` : 'Sem motivo informado na agenda.' : 'Esta consulta ainda não está ligada a um paciente.'}
          extra={pessoa && (pessoa.alergias.length
            ? <div className="cz-alergia"><TriangleAlert size={22} aria-hidden style={{ flexShrink: 0, marginTop: 1 }} />{alergiaEmFrase(pessoa.alergias)}</div>
            : <div style={{ marginTop: 10, fontSize: 18 }}>{pessoa.ficha === 'falhou' ? 'Não deu para abrir a ficha. Pergunte sobre alergias.' : pessoa.ficha ? 'Abrindo a ficha…' : 'Nenhuma alergia registrada na ficha.'}</div>)}>
          {titulo}
        </TituloAzul>
        <ColunaAzul larga>
          <ConsentimentoGravacao azul marcado={autorizou} onChange={onAutorizar} nome={pessoa?.primeiro} />
          {mic === 'bloqueado' && <AvisoAzul>O microfone está bloqueado neste navegador. Toque no ícone ao lado do endereço do site, libere o microfone e recarregue a página.</AvisoAzul>}
          <OpcaoAzul principal icone={Mic} titulo="Começar a ouvir" onClick={comecar} disabled={!autorizou}
            apoio={!autorizou ? 'Marque a autorização acima para começar' : mic === 'primeira' ? 'O navegador vai pedir para usar o microfone. Toque em Permitir.' : 'O prontuário aparece quando você encerrar'} />
          <OpcaoAzul icone={Type} titulo="Escrever ou colar o texto" onClick={onEscrever} />
          {onFicha && <OpcaoAzul icone={ClipboardList} titulo="Ver a ficha antes" onClick={onFicha} />}
          <div style={{ marginTop: 10 }}><ChaveAoVivo azul /></div>
        </ColunaAzul>
      </TelaAzul>
  )
}

type Escuta = {
  ouvindo: boolean; pausado: boolean; segundos: number; nivel?: () => number
  erro?: string | null; vozBaixa?: boolean; conexao?: string; frase?: string
}

function TelaOuvindo({ pessoa, escuta, ditado, notas, onPausar, onEncerrar, onVer, onTentar, onDesistir }: {
  pessoa: PessoaDaConsulta | null; escuta: Escuta; ditado?: boolean; notas?: string[]
  onPausar: () => void; onEncerrar: () => void; onVer?: () => void; onTentar: () => void; onDesistir: () => void
}) {
  const { ouvindo, pausado, erro } = escuta
  const estado = erro && !ouvindo ? 'Não estamos ouvindo' : pausado ? 'Pausado' : !ouvindo ? 'Ligando o microfone' : ditado ? 'Ouvindo o ditado' : 'Ouvindo a consulta'
  const semTexto = escuta.conexao === 'reconectando' || escuta.conexao === 'sem_ao_vivo'
  return (
      <TelaAzul composicao="aovivo" topo={<Pessoa p={pessoa} comAlergia />} direita={<div className="cz-topo-acoes">
        {onVer ? <AcaoAzul tom="translucida" icone={ClipboardList} onClick={onVer}>Ver prontuário</AcaoAzul> : <AcaoAzul tom="translucida" icone={X} onClick={onDesistir}>Descartar</AcaoAzul>}
      </div>}>
        <NumeroAzul mudo rotulo={estado}>{mmss(escuta.segundos)}</NumeroAzul>
        <OndaDeVoz ativa={ouvindo && !pausado} nivel={escuta.nivel} />
        <p className="cz-frase">{escuta.frase || ''}</p>
        {ouvindo && !pausado && escuta.vozBaixa && <p className="cz-nota" role="status">A voz está chegando baixa. Aproxime o microfone, se puder.</p>}
        {ouvindo && semTexto && <p className="cz-nota" role="status">O texto na tela parou, mas a gravação continua. Ele volta quando você encerrar.</p>}
        {!!notas?.length && <div className="cz-nota" aria-live="polite">{notas.map((n, i) => <div key={i} style={{ marginTop: i ? 6 : 0 }}>{n}</div>)}</div>}
        {erro && <div style={{ marginTop: 20, maxWidth: 560 }}><AvisoAzul>{erro}</AvisoAzul></div>}
        <div className="cz-botoes">
          {erro && !ouvindo ? <>
            <AcaoAzul tom="translucida" onClick={onDesistir}>Voltar</AcaoAzul>
            <AcaoAzul tom="branca" icone={Mic} onClick={onTentar}>Tentar de novo</AcaoAzul>
          </> : <>
            <AcaoAzul tom="translucida" icone={pausado ? Play : Pause} onClick={onPausar} disabled={!ouvindo}>{pausado ? 'Continuar' : 'Pausar'}</AcaoAzul>
            <AcaoAzul tom="branca" seta onClick={onEncerrar} disabled={!ouvindo}>{ditado ? 'Encerrar e organizar' : 'Encerrar e revisar'}</AcaoAzul>
          </>}
        </div>
      </TelaAzul>
  )
}

/**
 * A IA responde tudo de uma vez: enquanto não responde, nenhuma parte aparece como pronta.
 * `prontas` é null até a resposta chegar.
 */
function TelaEscrevendo({ pessoa, titulo, etapa, partes, prontas }: { pessoa: PessoaDaConsulta | null; titulo: string; etapa: string; partes: string[]; prontas: boolean[] | null }) {
  return (
      <TelaAzul topo={<Pessoa p={pessoa} />}>
        <TituloAzul apoio={<span role="status">{prontas ? 'Pronto. Abrindo para você revisar.' : etapa}</span>}
          extra={!prontas && <div className="cz-anda" role="progressbar" aria-label={titulo}><i /></div>}>
          {titulo}
        </TituloAzul>
        <ColunaAzul larga>
          <ul className="cz-partes">
            {partes.map((t, i) => {
              const feita = !!prontas?.[i]
              return <li key={t} data-pronta={feita}>{feita ? <CircleCheck size={24} aria-hidden /> : <CircleDashed size={24} aria-hidden />}<span>{t}</span>{prontas && !feita && <span style={{ fontSize: 15 }}>não foi citado</span>}</li>
            })}
          </ul>
        </ColunaAzul>
      </TelaAzul>
  )
}

function TelaEncerrada({ pessoa, hora, onVer, children }: { pessoa: PessoaDaConsulta | null; hora: string; onVer: () => void; children: React.ReactNode }) {
  return (
      <TelaAzul topo={<Pessoa p={pessoa} />}>
        <TituloAzul apoio={`Prontuário assinado às ${hora} e salvo ${pessoa ? `na ficha de ${pessoa.primeiro}` : 'nas suas consultas'}.`}
          extra={<div style={{ marginTop: 16 }}><LinkAzul forte onClick={onVer}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>Ver o prontuário<ArrowRight size={16} aria-hidden /></span></LinkAzul></div>}>
          Consulta encerrada
        </TituloAzul>
        <ColunaAzul larga>{children}</ColunaAzul>
      </TelaAzul>
  )
}

export type Momento = 'pronta' | 'ouvindo' | 'escrevendo' | 'encerrada'
const ROTULO: Record<Momento, [consulta: string, ditado: string]> = {
  pronta: ['Antes de começar a consulta', 'Antes de começar o ditado'], ouvindo: ['Consulta em andamento', 'Ditado em andamento'],
  escrevendo: ['Escrevendo o prontuário', 'Organizando o ditado'], encerrada: ['Consulta encerrada', 'Ditado encerrado'],
}

/** Uma camada só para todos os momentos: trocar de um para o outro não pisca o app por baixo. */
export function ConsultaAzul({ momento, c, pessoa = null, ditado, notas, onEscrever, onFicha, onFechar, onVer, onDesistir, encerrada }: {
  momento: Momento | null; c: Consulta; pessoa?: PessoaDaConsulta | null; ditado?: boolean; notas?: string[]
  onEscrever?: () => void; onFicha?: () => void
  onFechar: () => void            // sair da tela azul sem mexer na consulta
  onVer?: () => void              // ver o prontuário enquanto a gravação continua
  onDesistir: () => void
  encerrada?: React.ReactNode     // próximos passos
}) {
  if (!momento) return null
  const esc = momento === 'ouvindo' ? onVer || onDesistir : momento === 'escrevendo' ? undefined : onFechar
  return (
    <CamadaAzul rotulo={ROTULO[momento][ditado ? 1 : 0]} onEsc={esc}>
      {momento === 'pronta' && <TelaPronta pessoa={pessoa} autorizou={c.autorizou} onAutorizar={c.setAutorizou} onComecar={c.iniciar} onEscrever={onEscrever || onFechar} onFicha={onFicha} onFechar={onFechar} />}
      {momento === 'ouvindo' && <TelaOuvindo pessoa={pessoa} escuta={c.escuta} ditado={ditado} notas={notas} onPausar={c.pausar} onEncerrar={c.parar} onVer={onVer} onTentar={c.iniciar} onDesistir={onDesistir} />}
      {momento === 'escrevendo' && <TelaEscrevendo pessoa={pessoa} titulo={ditado ? 'Organizando o ditado' : 'Escrevendo o prontuário'} etapa={c.etapa} partes={c.partes} prontas={c.prontas} />}
      {momento === 'encerrada' && <TelaEncerrada pessoa={pessoa} hora={c.assinadoEm ? horaDe(c.assinadoEm) : ''} onVer={onFechar}>{encerrada}</TelaEncerrada>}
    </CamadaAzul>
  )
}
